# news-reel

A skill for Claude Code and Codex. Paste a story link from banglapapersbd.com or domkabangla.onrender.com and get a
finished vertical Bangla news reel: `reel.mp4`, `caption.txt` and `sources.txt`.

## Install (Windows)

Open PowerShell, paste this and press Enter:

```powershell
irm https://raw.githubusercontent.com/Mahmud-007/news-reel/main/install.ps1 | iex
```

Or tell Claude Code or Codex: "Install the skill from github.com/Mahmud-007/news-reel".

You need nothing beforehand. The installer brings its own Node.js, Python and browser in `%USERPROFILE%\.news-reel`,
needs no admin rights and leaves anything you already have alone. It takes a few minutes and about 1 GB.

The voice needs your own Gemini API key, which is [free to make](https://aistudio.google.com/apikey). The installer
asks for it, or opens a file to paste it in. Never paste it into the agent chat.

## Use

Restart your agent, then paste a story link in any folder. Say "review" to approve the script before the reel is made.
To call the skill by name, use `/news-reel <link>` in Claude Code or `$news-reel <link>` in Codex. Codex may ask you
to allow internet access and saving files.

Reels are saved in `Videos\news-reel`.

## Update, keys and uninstall

- **Update:** run the install command again. Keys and reels are kept.
- **Change a key**, or add `PEXELS_API_KEY` for stock footage:

  ```powershell
  & "$env:USERPROFILE\.news-reel\news-reel.cmd" keys
  ```
- **Check the installation:**

  ```powershell
  & "$env:USERPROFILE\.news-reel\news-reel.cmd" doctor
  ```
- **Uninstall:** removes the skill and your saved keys, and keeps your reels.

  ```powershell
  & "$env:USERPROFILE\.news-reel\news-reel.cmd" uninstall
  ```

## For agents asked to install this

Run the install command above in PowerShell, with a timeout of at least 10 minutes. Then pass on what its last lines say.
Do not ask the user for an API key in chat.

## Before you post a reel

- Reels show outlets' pictures and videos with a credit. A credit is not a licence: check that you may use them.
- Remotion, which draws the reels, is free for individuals and companies of up to 3 people. Larger companies need a
  [paid licence](https://www.remotion.dev/docs/license/pricing.md).
