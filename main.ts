import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Only game and screenshot bytes enter the package; no timestamps in the dossier.
const root = fileURLToPath(new URL('.', import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
if (output === resolve(root) || resolve(root).startsWith(output + '/')) {
  throw new Error('Output must not contain the source repository');
}
mkdirSync(output, { recursive: true });
for (const name of ['game', 'screenshots']) {
  rmSync(join(output, name), { recursive: true, force: true });
  cpSync(join(root, name), join(output, name), { recursive: true });
}
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};
writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
console.log('Packaged LANTERN LINE → ' + output);
