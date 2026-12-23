// Starts the CLI from any folder. In an installed copy it also puts the private Node.js and Python
// first on PATH, for this process only, and reads the keys and output folder kept beside the app.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const home = path.dirname(app);
const configFile = path.join(home, 'config.json');
const env = { ...process.env };

if (fs.existsSync(configFile)) {
  const { out } = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  // Windows names it "Path", and a copied environment is case sensitive.
  const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
  const own = [path.dirname(process.execPath), path.join(home, 'runtime', 'venv', 'Scripts')];
  env[key] = [...own, env[key]].filter(Boolean).join(path.delimiter);
  env.PYTHONUTF8 = '1';
  env.REEL_OUT ||= out;
  env.DOTENV_CONFIG_PATH = path.join(home, '.env');
  env.DOTENV_CONFIG_QUIET = 'true';
}

const [cmd, ...rest] = process.argv.slice(2);
// The CLI runs in the app folder, so a story folder given relative to here is made absolute first.
const withDir = ['validate', 'voice', 'footage', 'render', 'package', 'finish', 'quote'];
if (withDir.includes(cmd) && rest[0]) rest[0] = path.resolve(rest[0]);

const tsx = path.join(app, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const args = [tsx, path.join(app, 'src', 'cli.ts'), ...(cmd ? [cmd, ...rest] : [])];
const res = spawnSync(process.execPath, args, { cwd: app, env, stdio: 'inherit' });
if (res.error) console.error(res.error.message);
process.exit(res.status ?? 1);
