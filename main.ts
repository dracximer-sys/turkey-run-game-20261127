// GOBBLE DASH — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into /output (or
// $MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with the vendored make.fun library — exactly the summary the judge
// reads. The copy is a plain recursive copy and the dossier is built
// from the copied files, so two runs over the same repository agree
// byte for byte. Nothing here reads the network, the clock, or the
// environment beyond the output directory.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');
if (!existsSync(gameDir)) {
  throw new Error('game/ is missing next to main.ts — nothing to hand in');
}

// Start from a clean output directory so a stale file from an earlier
// run can never leak into the entry. Only the CONTENTS are removed:
// the grader mounts /output itself and runs as an unprivileged user,
// so removing the directory itself fails with EPERM — that was the
// run_completes rejection of round 1 (exit 1 at this line).
// The copy keeps the read-only modes of the read-only repository, so
// stale entries are made writable first: without that, a second run
// over its own output fails with EACCES on the copied game/ tree.
const makeWritable = (p) => {
  if (lstatSync(p).isDirectory()) {
    for (const e of readdirSync(p)) makeWritable(join(p, e));
  }
  chmodSync(p, 0o755);
};
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  const p = join(out, entry);
  makeWritable(p);
  rmSync(p, { recursive: true, force: true });
}
cpSync(gameDir, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the dossier text; the other caps refuse an entry the scorer would
// refuse (more than 4 screenshots or one over 256 KiB; more than 993
// files in game/ or 48 MiB of game files in all, or a path under game/
// over 1000 bytes). game/ counts beside /output's own 1000-entry cap,
// its screenshots/ and dossier.json, so the game is kept well under them.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
