// Config for the Remotion CLI and Studio (`npx remotion studio`).
// The render runner calls bundle() directly and passes its own publicDir.
import { Config } from '@remotion/cli/config';

Config.setEntryPoint('src/render/index.ts');
// assets/ holds fonts/ (and music/ when present), the same layout the runner builds.
Config.setPublicDir('assets');
Config.setVideoImageFormat('jpeg');
