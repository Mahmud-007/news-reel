# Installs or updates the news-reel skill for Claude Code and Codex on Windows.
#   irm https://raw.githubusercontent.com/Mahmud-007/news-reel/main/install.ps1 | iex
# Everything goes in %USERPROFILE%\.news-reel. No admin rights; nothing on PATH or in the registry changes.
# This file must stay plain ASCII: Windows PowerShell 5.1 misreads anything else.
param([switch]$Uninstall)

function Install-NewsReel {
    param([bool]$Remove)
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    $NodeVersion = '22.24.0'
    $NodeSha = '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366'
    $UvVersion = '0.14.0'
    $UvSha = '4599e5fcab7f4eb1c1524c2ead0a95f825971b5d32015cdc22477193b4b7e27f'
    $Source = 'https://github.com/Mahmud-007/news-reel/archive/refs/heads/main.zip'
    $Marker = '<!-- written by the news-reel installer -->'

    $base = $env:USERPROFILE
    $root = Join-Path $base '.news-reel'
    $app = Join-Path $root 'app'
    $new = Join-Path $root 'app.new'
    $old = Join-Path $root 'app.old'
    $runtime = Join-Path $root 'runtime'
    $tmp = Join-Path $root 'tmp'
    $envFile = Join-Path $root '.env'
    $configFile = Join-Path $root 'config.json'
    $skillDirs = @((Join-Path $base '.claude\skills\news-reel'), (Join-Path $base '.agents\skills\news-reel'))
    $utf8 = New-Object System.Text.UTF8Encoding($false)

    function Say($text) { Write-Host $text }
    function Test-Ours($dir) {
        $file = Join-Path $dir 'SKILL.md'
        return (Test-Path -LiteralPath $file) -and ([IO.File]::ReadAllText($file).Contains($Marker))
    }
    # Runs a program; its messages are shown only when it fails.
    function Invoke-Tool($what, $exe, [string[]]$arguments) {
        $ErrorActionPreference = 'Continue'
        $output = & $exe @arguments 2>&1 | ForEach-Object { "$_" }
        if ($LASTEXITCODE -ne 0) {
            $output | Select-Object -Last 40 | ForEach-Object { Write-Host "  $_" }
            throw "$what failed (exit code $LASTEXITCODE)."
        }
    }
    function Get-Archive($url, $sha, $name) {
        $file = Join-Path $tmp $name
        try { Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $file }
        catch { throw "Could not download $url - $($_.Exception.Message)" }
        if ($sha -and (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $sha) {
            throw "The download $name does not match its known checksum, so it was not used."
        }
        return $file
    }
    function Expand-To($file, $dir) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
        Invoke-Tool "Unpacking $(Split-Path -Leaf $file)" (Join-Path $env:SystemRoot 'System32\tar.exe') @('-xf', $file, '-C', $dir)
    }

    if ($Remove) {
        foreach ($dir in $skillDirs) { if (Test-Ours $dir) { Remove-Item -LiteralPath $dir -Recurse -Force } }
        if (Test-Path -LiteralPath $configFile) {
            $out = (Get-Content -Raw -Encoding UTF8 -LiteralPath $configFile | ConvertFrom-Json).out
            Remove-Item -LiteralPath $root -Recurse -Force
            Say "news-reel is removed, with its saved API keys. Your reels are still in $out"
        } else { Say 'news-reel is not installed.' }
        return
    }

    if (-not [Environment]::Is64BitOperatingSystem) { throw 'news-reel needs 64-bit Windows.' }
    Say 'Installing news-reel. This takes a few minutes and about 1 GB of disk space.'
    foreach ($dir in @($tmp, $new)) { if (Test-Path -LiteralPath $dir) { Remove-Item -LiteralPath $dir -Recurse -Force } }
    # An earlier update that stopped halfway: put the working version back.
    if ((Test-Path -LiteralPath $old) -and -not (Test-Path -LiteralPath $app)) { Rename-Item -LiteralPath $old -NewName 'app' }
    New-Item -ItemType Directory -Force -Path $root, $runtime, $tmp | Out-Null

    $saved = @{}
    $names = 'Path', 'UV_PYTHON_INSTALL_DIR', 'UV_CACHE_DIR', 'UV_PYTHON_INSTALL_REGISTRY', 'UV_PYTHON_INSTALL_BIN', 'UV_NO_CONFIG', 'npm_config_cache', 'npm_config_update_notifier'
    foreach ($name in $names) { $saved[$name] = [Environment]::GetEnvironmentVariable($name) }
    try {
        Say '1/5 Node.js'
        $node = Join-Path $runtime "node-v$NodeVersion-win-x64"
        if (-not (Test-Path -LiteralPath (Join-Path $node 'ready'))) {
            $file = Get-Archive "https://nodejs.org/dist/v$NodeVersion/node-v$NodeVersion-win-x64.zip" $NodeSha 'node.zip'
            Expand-To $file $runtime
            New-Item -ItemType File -Force -Path (Join-Path $node 'ready') | Out-Null
        }
        $nodeExe = Join-Path $node 'node.exe'
        $env:Path = "$node;$env:Path"
        $env:npm_config_cache = Join-Path $tmp 'npm'
        $env:npm_config_update_notifier = 'false'

        Say '2/5 Python'
        $uv = Join-Path $runtime "uv-$UvVersion\uv.exe"
        if (-not (Test-Path -LiteralPath $uv)) {
            $file = Get-Archive "https://github.com/astral-sh/uv/releases/download/$UvVersion/uv-x86_64-pc-windows-msvc.zip" $UvSha 'uv.zip'
            Expand-To $file (Split-Path $uv)
        }
        $env:UV_PYTHON_INSTALL_DIR = Join-Path $runtime 'python'
        $env:UV_CACHE_DIR = Join-Path $tmp 'uv'
        $env:UV_PYTHON_INSTALL_REGISTRY = '0'
        $env:UV_PYTHON_INSTALL_BIN = '0'
        $env:UV_NO_CONFIG = '1'
        $venv = Join-Path $runtime 'venv'
        $python = Join-Path $venv 'Scripts\python.exe'
        if (-not (Test-Path -LiteralPath $python)) {
            Invoke-Tool 'Installing Python' $uv @('venv', '--managed-python', '--python', '3.12', $venv)
        }
        Invoke-Tool 'Installing the Python packages' $uv @('pip', 'install', '--upgrade', '--python', $python, 'numpy>=2,<3', 'yt-dlp')

        Say '3/5 The skill'
        $from = $env:NEWS_REEL_SOURCE   # A local zip, for testing a release before it is published.
        if (-not $from) { $from = Get-Archive $Source $null 'news-reel.zip' }
        Expand-To $from (Join-Path $tmp 'src')
        $package = Get-ChildItem -LiteralPath (Join-Path $tmp 'src') -Recurse -Depth 1 -Filter 'package.json' | Select-Object -First 1
        if (-not $package) { throw 'The downloaded skill is incomplete.' }
        Move-Item -LiteralPath $package.DirectoryName -Destination $new
        Push-Location -LiteralPath $new
        try { Invoke-Tool 'Installing the packages' $nodeExe @((Join-Path $node 'node_modules\npm\bin\npm-cli.js'), 'ci', '--omit=dev', '--no-audit', '--no-fund') }
        finally { Pop-Location }

        Say '4/5 The browser that draws the reels'
        $browser = Join-Path $app 'node_modules\.remotion'
        if (Test-Path -LiteralPath $browser) { Copy-Item -LiteralPath $browser -Destination (Join-Path $new 'node_modules\.remotion') -Recurse }
        if (-not (Test-Path -LiteralPath $configFile)) {
            $out = $env:NEWS_REEL_OUT
            if (-not $out) { $out = Join-Path ([Environment]::GetFolderPath('MyVideos')) 'news-reel' }
            [IO.File]::WriteAllText($configFile, (@{ out = $out } | ConvertTo-Json), $utf8)
        }
        $out = (Get-Content -Raw -Encoding UTF8 -LiteralPath $configFile | ConvertFrom-Json).out
        if (-not (Test-Path -LiteralPath $envFile)) { Copy-Item -LiteralPath (Join-Path $new '.env.example') -Destination $envFile }
        Invoke-Tool 'The self-check' $nodeExe @((Join-Path $new 'bin\news-reel.mjs'), 'doctor')

        Say '5/5 Adding it to Claude Code and Codex'
        if (Test-Path -LiteralPath $old) { Remove-Item -LiteralPath $old -Recurse -Force }
        if (Test-Path -LiteralPath $app) {
            try { Rename-Item -LiteralPath $app -NewName 'app.old' }
            catch { throw 'The installed version is in use. Wait for any reel to finish, then run this again.' }
        }
        try { Rename-Item -LiteralPath $new -NewName 'app' }
        catch { if (Test-Path -LiteralPath $old) { Rename-Item -LiteralPath $old -NewName 'app' }; throw }
        if (Test-Path -LiteralPath $old) { Remove-Item -LiteralPath $old -Recurse -Force -ErrorAction SilentlyContinue }

        $full = Join-Path $app '.claude\skills\news-reel\SKILL.md'
        $header = [regex]::Match([IO.File]::ReadAllText($full), '(?s)\A---\r?\n.*?\r?\n---\r?\n').Value
        $run = '"{0}" "{1}"' -f $nodeExe.Replace('\', '/'), (Join-Path $app 'bin\news-reel.mjs').Replace('\', '/')
        $body = @"
$header
$Marker

# News reel (installed copy)

Wherever the instructions say ``news-reel <command>``, run this, from any folder:

- Bash: ``$run <command>``
- PowerShell: ``& $run <command>``

Reels are saved in ``$out``. API keys are kept in ``$envFile``: never read, print or ask for them. When one is missing, tell the user to add it to that file (``notepad "$envFile"`` opens it). Node.js, Python and the other tools are bundled: install nothing. If a tool fails, run the ``doctor`` command.

Now read the full instructions in ``$($full.Replace('\', '/'))`` and follow them exactly.
"@
        $skipped = @()
        foreach ($dir in $skillDirs) {
            if ((Test-Path -LiteralPath $dir) -and -not (Test-Ours $dir)) { $skipped += $dir; continue }
            New-Item -ItemType Directory -Force -Path $dir | Out-Null
            [IO.File]::WriteAllText((Join-Path $dir 'SKILL.md'), $body, $utf8)
        }
        $cmd = @('@echo off', 'if /i "%~1"=="uninstall" goto uninstall', 'if /i "%~1"=="keys" goto keys',
            ('"%~dp0runtime\{0}\node.exe" "%~dp0app\bin\news-reel.mjs" %*' -f (Split-Path -Leaf $node)), 'exit /b %errorlevel%',
            ':keys', 'start "" notepad "%~dp0.env"', 'exit /b 0',
            ':uninstall', 'copy /y "%~dp0app\install.ps1" "%TEMP%\news-reel-uninstall.ps1" >nul',
            '(goto) 2>nul & powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\news-reel-uninstall.ps1" -Uninstall')
        [IO.File]::WriteAllText((Join-Path $root 'news-reel.cmd'), (($cmd -join "`r`n") + "`r`n"), $utf8)
    }
    finally {
        foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name, $saved[$name]) }
        foreach ($dir in @($tmp, $new)) { if (Test-Path -LiteralPath $dir) { Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue } }
    }

    $text = [IO.File]::ReadAllText($envFile)
    if ($text -match '(?m)^GEMINI_API_KEY=[ \t]*\r?$' -and $text -match '(?m)^AZURE_SPEECH_KEY=[ \t]*\r?$') {
        # An agent runs this without a keyboard, and the key must not pass through its chat.
        if ([Console]::IsInputRedirected -or $env:CLAUDECODE -or $env:NEWS_REEL_NO_PROMPT) {
            Say "NEXT: the user must put their own Gemini API key after GEMINI_API_KEY= in $envFile and save it."
            Say 'They can make a free key at https://aistudio.google.com/apikey. Do not ask for the key in chat.'
            if (-not $env:NEWS_REEL_NO_PROMPT) { try { Start-Process notepad.exe "`"$envFile`"" } catch { } }
        } else {
            Say 'The voice needs your own Gemini API key. Make a free one at https://aistudio.google.com/apikey'
            $secure = Read-Host 'Paste the key and press Enter (it stays hidden), or press Enter to skip' -AsSecureString
            $key = (New-Object Net.NetworkCredential('', $secure)).Password.Trim()
            if ($key) {
                $filled = [regex]::Replace($text, '(?m)^GEMINI_API_KEY=[ \t]*', { param($m) "GEMINI_API_KEY=$key" })
                [IO.File]::WriteAllText($envFile, $filled, $utf8)
            } else { Say "Skipped. Add it later: $root\news-reel.cmd keys" }
        }
    }
    foreach ($dir in $skipped) { Say "NOT ADDED: $dir already holds a different news-reel skill. Rename or remove it, then run this again." }
    if ($skipped.Count -lt $skillDirs.Count) {
        Say 'Done. Restart Claude Code or Codex, then paste a BanglaPapers or Domka Bangla story link.'
    }
}

Install-NewsReel -Remove ([bool]$Uninstall)
