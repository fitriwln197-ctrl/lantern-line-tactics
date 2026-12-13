// Lantern Line hand-in program.
// Copies game/ and screenshots/ into the output directory and writes the
// dossier the judge reads, using the kit's buildDossier unchanged.
// Runs on Node 22 standard library only; MAKEFUN_OUTPUT_DIR stands in for
// /output outside the grader. Both grader runs write identical bytes:
// the copy order is sorted and the dossier is a pure function of the files.
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Start from an empty output so no stale file can leak into the entry.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir).sort()) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}

for (const part of ['game', 'screenshots']) {
  cpSync(join(root, part), join(outDir, part), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log('Lantern Line handed in: game/, screenshots/ and dossier.json (' + dossier.length + ' bytes) in ' + outDir);
