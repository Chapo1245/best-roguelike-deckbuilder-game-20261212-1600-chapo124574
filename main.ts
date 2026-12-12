// EMBERFUSE hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json there with the vendored make.fun library, so the judge reads
// exactly the game and screenshots in this repo. Both runs write the same
// bytes: the copy is a plain recursive copy and buildDossier is pure.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: at most 4 screenshots of 256 KiB, game/ at most 993
// entries and 48 MiB, paths at most 1000 bytes, dossier text capped at
// 160 KiB. Passing them here makes a local run refuse what the gate would.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyEntryTree('game');
copyEntryTree('screenshots');

try {
  const dossier = buildDossier(outputDir, gateCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`EMBERFUSE: dossier.json written (${dossier.length} bytes) to ${outputDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`EMBERFUSE: dossier refused: ${err.message}`);
  process.exitCode = 1;
}
