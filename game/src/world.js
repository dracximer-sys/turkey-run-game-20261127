// world.js — the escape route itself: what spawns ahead of the turkey,
// where it sits, and when it is dangerous. The world is a stream of
// obstacles, hiding spots, food and the farm's own dangers, generated
// from the seeded RNG as the turkey runs. Stages change what spawns:
// the farmyard grows fences and pumpkins, the farmhouse adds knives,
// the kitchen adds the oven and the carving knife.
//
// Coordinates: every entity has an x in world pixels (the ground scrolls
// left as the turkey runs right) and a kind. Screen x = x - cameraX.

import { GROUND_Y, TUNING, stageIndexAt } from './config.js';
import { pick, range, rangeInt } from './rng.js';

// Obstacle kinds, each with its own size and danger.
export const OBSTACLE_DEFS = {
  fence: { w: 26, h: 74, jumpable: true, label: 'Fence' },
  haybale: { w: 64, h: 64, jumpable: true, hideSpot: true, label: 'Hay bale' },
  puddle: { w: 120, h: 14, jumpable: true, slows: true, label: 'Mud puddle' },
  pumpkin: { w: 52, h: 52, jumpable: true, rolls: true, label: 'Rolling pumpkin' },
  knife: { w: 54, h: 16, jumpable: true, flies: true, label: 'Carving knife' },
  oven: { w: 110, h: 120, jumpable: false, blasts: true, label: 'Hot oven' },
};

const STAGE_SPAWNS = [
  ['fence', 'fence', 'haybale', 'puddle', 'pumpkin', 'pumpkin'],
  ['fence', 'haybale', 'puddle', 'pumpkin', 'knife', 'knife'],
  ['knife', 'oven', 'pumpkin', 'knife', 'oven', 'puddle'],
];

export class World {
  constructor(rng) {
    this.rng = rng;
    this.obstacles = []; // {kind, x, y, w, h, state...}
    this.corn = []; // {x, y, taken}
    this.nextObstacleX = 900; // world x of the next spawn
    this.nextCornX = 700;
    this.spawnedTo = 0;
  }

  // Advance the generator so everything up to worldX exists.
  generateUpTo(worldX, distance) {
    const stage = stageIndexAt(distance);
    while (this.nextObstacleX < worldX + 1600) {
      const kind = pick(this.rng, STAGE_SPAWNS[stage]);
      const def = OBSTACLE_DEFS[kind];
      const x = this.nextObstacleX;
      const obstacle = {
        kind,
        x,
        y: GROUND_Y - def.h,
        w: def.w,
        h: def.h,
        // knife swings, oven blasts, pumpkin rolls: per-obstacle timers.
        phase: this.rng() * Math.PI * 2,
        blastTimer: range(this.rng, 1.2, 2.6),
        blasting: false,
        blastLeft: 0,
        hit: false,
        passed: false,
      };
      // The oven sits against the back wall: its danger is the blast of
      // hot air from its open door, not its body.
      if (kind === 'oven') obstacle.y = GROUND_Y - def.h;
      this.obstacles.push(obstacle);
      const gap = range(
        this.rng,
        TUNING.obstacleGapMin - stage * 40,
        TUNING.obstacleGapMax - stage * 50,
      );
      this.nextObstacleX = x + def.w + Math.max(240, gap);
    }
    while (this.nextCornX < worldX + 1600) {
      // Corn grows in little arcs of three, sometimes high (jump for it).
      const high = this.rng() < 0.3;
      const baseY = high ? GROUND_Y - 150 : GROUND_Y - 52;
      for (let i = 0; i < 3; i++) {
        this.corn.push({
          x: this.nextCornX + i * 44,
          y: baseY - Math.sin((i / 2) * Math.PI) * 26,
          taken: false,
          golden: false,
        });
      }
      // Rare golden feather, worth a lot, floating just out of reach.
      if (this.rng() < 0.16) {
        this.corn.push({
          x: this.nextCornX + rangeInt(this.rng, 0, 200),
          y: GROUND_Y - 210,
          taken: false,
          golden: true,
        });
      }
      this.nextCornX += range(this.rng, TUNING.cornGapMin, TUNING.cornGapMax) * 3;
    }
    this.spawnedTo = worldX;
  }

  // Per-frame updates: pumpkins roll, knives swing, ovens blast.
  update(dt, distance) {
    const stage = stageIndexAt(distance);
    for (const obstacle of this.obstacles) {
      if (obstacle.kind === 'pumpkin') {
        obstacle.x -= dt * (60 + stage * 25); // rolls back toward the turkey
        obstacle.phase += dt * 6;
      }
      if (obstacle.kind === 'knife') {
        // A thrown carving knife flies at head height, spinning: jump it.
        obstacle.x -= dt * 330;
        obstacle.phase += dt * 12;
      }
      if (obstacle.kind === 'oven') {
        obstacle.blastTimer -= dt;
        if (obstacle.blastTimer <= 0 && !obstacle.blasting) {
          obstacle.blasting = true;
          obstacle.blastLeft = 0.9;
          obstacle.blastTimer = range(this.rng, 2.2, 3.6);
        }
        if (obstacle.blasting) {
          obstacle.blastLeft -= dt;
          if (obstacle.blastLeft <= 0) obstacle.blasting = false;
        }
      }
    }
  }

  // The nearest hay bale the turkey can duck behind, if any.
  haystackNear(turkeyX, rangePx = 90) {
    for (const obstacle of this.obstacles) {
      if (obstacle.kind !== 'haybale') continue;
      const center = obstacle.x + obstacle.w / 2;
      if (Math.abs(center - turkeyX) < rangePx + obstacle.w / 2) return obstacle;
    }
    return null;
  }

  // Drop everything far behind the camera; the farm never looks back.
  prune(behindX) {
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > behindX - 100);
    this.corn = this.corn.filter((c) => c.x > behindX - 100 && !c.taken);
  }

  // A thrown knife flies at head height; its danger zone is the blade.
  knifeDangerZone(obstacle) {
    return { x: obstacle.x + obstacle.w / 2, y: GROUND_Y - 62, radius: 32 };
  }

  // The oven's blast is a jet of hot air to the left of its door.
  ovenDangerZone(obstacle) {
    if (!obstacle.blasting) return null;
    return { x: obstacle.x - 50, y: GROUND_Y - 46, w: 120, h: 92 };
  }
}
