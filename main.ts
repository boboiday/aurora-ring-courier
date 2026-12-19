// Aurora Ring Courier — entry builder.
// Copies the static game and its screenshots into the output directory and
// writes the make.fun dossier describing them. Runs on Node 22+ with no
// dependencies beyond the vendored dossier helper.
import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function copyTree(name: string): void {
  const source = join(here, name);
  if (!existsSync(source)) {
    throw new Error(`Aurora Ring Courier: missing ${name}/ next to main.ts`);
  }
  cpSync(source, join(outputDir, name), { recursive: true });
  console.log(`copied ${name}/ -> ${join(outputDir, name)}`);
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');

  const dossier = buildDossier(here, {
    text_max_bytes: 262144,
    screenshots: { max: 8, max_bytes: 262144 },
    game_max_files: 64,
    game_max_bytes: 4194304,
    game_path_max_bytes: 1000,
  });
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  console.log(`wrote ${dossierPath} (${dossier.byteLength} bytes)`);
  console.log('Aurora Ring Courier is ready: open game/index.html to fly the dawn post.');
}

main();
