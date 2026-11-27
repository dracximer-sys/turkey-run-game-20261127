// main.js — the game itself: the loop, the states, the collisions and
// the screenshot mode. The turkey runs from the farmyard to the forest
// gate while Farmer Gus chases him; the kitchen waits at the end of the
// road with its oven and its carving knife.
//
// States: title -> playing -> paused | caught | escaped -> playing.
// Screenshot mode (?shot=title|play|caught|escaped&seed=N) plays a
// scripted autopilot with a seeded RNG, freezes one frame and stops:
// the same URL always renders the same picture.

import {
  CANVAS_W,
  CANVAS_H,
  GRAVITY,
  GROUND_Y,
  FIXED_DT,
  TUNING,
  stageIndexAt,
} from './config.js';
import { makeRng } from './rng.js';
import { Input } from './input.js';
import { AudioBank } from './audio.js';
import { World, OBSTACLE_DEFS } from './world.js';
import { Farmer } from './farmer.js';
import { Turkey } from './turkey.js';
import { Renderer } from './render.js';
import { Hud, BUTTONS } from './hud.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot'); // title | play | caught | escaped
const seed = Number(params.get('seed') || '1') || 1;

export class Game {
  constructor() {
    this.rng = makeRng(seed);
    this.input = new Input(canvas);
    this.audio = new AudioBank();
    this.renderer = new Renderer(canvas);
    this.hud = new Hud();
    this.world = new World(this.rng);
    this.farmer = new Farmer();
    this.turkey = new Turkey();
    this.state = 'title';
    this.time = 0; // seconds since the run started (frozen in shot mode)
    this.cameraX = 0;
    this.stageIndex = 0;
    this.bestScore = 0;
    this.banner = null; // {text, subtext, time}
    this.endReason = '';
    this.frozen = false; // shot mode: one frame rendered, loop stopped
    this.shotSteps = 0;
    this.input.onFirstGesture = () => this.audio.unlock();
    this.announcedSpotted = false;
    this.announcedStage = -1;
    this.world.generateUpTo(CANVAS_W + 1600, 0);
  }

  get turkeyWorldX() {
    return this.cameraX + this.turkey.x;
  }

  startRun() {
    this.rng = makeRng(seed + Math.floor(Math.random() * 1e9));
    this.world = new World(this.rng);
    this.farmer.reset(0);
    this.turkey.reset();
    this.state = 'playing';
    this.time = 0;
    this.cameraX = 0;
    this.stageIndex = 0;
    this.banner = { text: 'RUN!', subtext: 'Farmer Gus is coming for dinner', time: 0 };
    this.announcedSpotted = false;
    this.announcedStage = 0;
    this.world.generateUpTo(CANVAS_W + 1600, 0);
    this.audio.startMusic();
    this.audio.gobble();
  }

  backToTitle() {
    this.state = 'title';
    this.audio.stopMusic();
    this.rng = makeRng(seed);
    this.world = new World(this.rng);
    this.farmer.reset(0);
    this.turkey.reset();
    this.time = 0;
    this.cameraX = 0;
    this.stageIndex = 0;
    this.banner = null;
    this.world.generateUpTo(CANVAS_W + 1600, 0);
  }

  endRun(escaped, reason) {
    this.state = escaped ? 'escaped' : 'caught';
    this.endReason = reason;
    this.bestScore = Math.max(this.bestScore, this.turkey.score);
    this.audio.stopMusic();
    if (escaped) {
      this.audio.escapeFanfare();
      this.renderer.burstConfetti(this.turkey.x, 200, 90);
    } else {
      this.audio.caughtSting();
      this.renderer.burstFeathers(this.turkey.x, this.turkey.y - 30, 26, ['#8a5a2b', '#d43d2a', '#f2a007']);
    }
  }

  // ---------- per-frame update ----------

  update(dt) {
    this.time += dt;
    if (this.banner) this.banner.time += dt;

    if (this.state === 'title') {
      if (this.input.wasPressed('confirm') || this.input.clickInside(BUTTONS.start)) {
        this.startRun();
      }
      return;
    }

    if (this.state === 'paused') {
      if (this.input.wasPressed('pause') || this.input.clickInside(BUTTONS.resume)) {
        this.state = 'playing';
      }
      return;
    }

    if (this.state === 'caught' || this.state === 'escaped') {
      if (this.input.wasPressed('confirm') || this.input.wasPressed('restart') || this.input.clickInside(BUTTONS.restart)) {
        this.startRun();
      }
      if (this.input.clickInside(BUTTONS.menu)) this.backToTitle();
      return;
    }

    // Playing.
    if (this.input.wasPressed('pause')) {
      this.state = 'paused';
      return;
    }
    if (this.input.wasPressed('mute') || this.input.clickInside(BUTTONS.sound)) {
      this.audio.toggleMute();
    }

    const move =
      (this.input.isHeld('right') ? 1 : 0) - (this.input.isHeld('left') ? 1 : 0);
    const wantsJump = this.input.wasPressed('jump');
    const wantsDash = this.input.wasPressed('dash');
    const wantsHide = this.input.isHeld('hide');
    const hideSpot = this.world.haystackNear(this.turkeyWorldX);

    this.turkey.stageBoost = this.stageIndex * TUNING.speedPerStage;
    this.turkey.update(dt, move, wantsJump, wantsDash, wantsHide, hideSpot);
    this.cameraX = this.turkey.distance * 10;

    this.world.generateUpTo(this.cameraX + CANVAS_W + 400, this.turkey.distance);
    this.world.update(dt, this.turkey.distance);
    this.world.prune(this.cameraX);

    const gap = this.farmer.gapTo(this.turkeyWorldX);
    const canSee = !this.turkey.hidden && gap < 700 && gap > -50;
    const nearOven = this.turkey.distance > 1150 && this.nearHazard('oven', 260);
    this.farmer.update(dt, this.turkeyWorldX, this.turkey, canSee, this.turkey.hidden, nearOven, this.rng);
    if (this.farmer.state === 'chase' && !this.announcedSpotted) {
      this.announcedSpotted = true;
      this.audio.spotted();
      this.banner = { text: 'SPOTTED!', subtext: 'Run, Tom, run!', time: 0 };
    }
    if (this.farmer.state !== 'chase') this.announcedSpotted = false;

    const newStage = stageIndexAt(this.turkey.distance);
    if (newStage !== this.stageIndex) {
      this.stageIndex = newStage;
      this.turkey.addScore(TUNING.stageBonus);
      const names = ['The Farmhouse', 'The Kitchen'];
      this.banner = { text: names[newStage - 1] || '', subtext: `+${TUNING.stageBonus} stage bonus`, time: 0 };
    }

    this.checkCollisions();
    this.checkFarmer();

    if (this.turkey.distance >= TUNING.escapeDistance) {
      this.endRun(true, 'escaped through the forest gate');
    }

    this.renderer.updateParticles(dt);
  }

  nearHazard(kind, rangePx) {
    for (const obstacle of this.world.obstacles) {
      if (obstacle.kind !== kind) continue;
      if (Math.abs(obstacle.x - this.turkeyWorldX) < rangePx) return true;
    }
    return false;
  }

  checkCollisions() {
    const turkey = this.turkey;
    const halfHit = turkey.hitWidth / 2;
    const tLeft = this.turkeyWorldX - halfHit;
    const tRight = this.turkeyWorldX + halfHit;
    const tTop = turkey.y - turkey.height;
    const tBottom = turkey.y;

    for (const obstacle of this.world.obstacles) {
      if (obstacle.x + obstacle.w < this.cameraX - 100) continue;
      if (obstacle.x > this.cameraX + CANVAS_W + 100) continue;
      if (obstacle.hit) continue;

      if (obstacle.kind === 'knife') {
        const zone = this.world.knifeDangerZone(obstacle);
        if (!obstacle.whistled && obstacle.x - this.turkeyWorldX < 320) {
          obstacle.whistled = true;
          this.audio.knifeWhistle();
        }
        const dx = this.turkeyWorldX - zone.x;
        const dy = (turkey.y - 28) - zone.y;
        if (dx * dx + dy * dy < zone.radius * zone.radius) {
          if (turkey.takeHit()) this.onHit(obstacle);
          obstacle.hit = true;
        }
        continue;
      }
      if (obstacle.kind === 'oven') {
        const zone = this.world.ovenDangerZone(obstacle);
        if (zone) {
          const zx = obstacle.x - 50;
          if (
            this.turkeyWorldX > zx && this.turkeyWorldX < zx + zone.w &&
            turkey.y > GROUND_Y - zone.h
          ) {
            if (turkey.takeHit()) this.onHit(obstacle);
            obstacle.hit = true;
            this.audio.ovenBlast();
          }
        }
        // The oven body is solid too: the blast check above is not the
        // whole story — the turkey must clear the oven itself, so the
        // generic solid-obstacle check below runs for ovens as well.
      }

      // Solid obstacles: a hit only counts when the turkey is low.
      const overlaps =
        tRight > obstacle.x + 4 && tLeft < obstacle.x + obstacle.w - 4 &&
        tBottom > obstacle.y + 6;
      if (!overlaps) continue;
      if (tBottom <= obstacle.y + 18) continue; // cleared it by jumping
      if (obstacle.kind === 'puddle') {
        turkey.stumble = Math.max(turkey.stumble, 0.35);
        obstacle.hit = true;
        continue;
      }
      if (turkey.takeHit()) this.onHit(obstacle);
      obstacle.hit = true;
    }

    // Corn and golden feathers.
    for (const item of this.world.corn) {
      if (item.taken) continue;
      const dx = item.x - this.turkeyWorldX;
      const dy = item.y - (turkey.y - 28);
      if (dx * dx + dy * dy < 48 * 48) {
        item.taken = true;
        turkey.collectCorn(item.golden);
        if (item.golden) this.audio.goldenFeather();
        else this.audio.pickup();
      }
    }
  }

  onHit(obstacle) {
    this.audio.thud();
    this.renderer.addShake(9);
    this.renderer.burstFeathers(this.turkey.x, this.turkey.y - 30, 14, ['#8a5a2b', '#6e4520', '#f2a007']);
    if (this.turkey.lives <= 0) {
      this.endRun(false, `caught by Farmer Gus near a ${OBSTACLE_DEFS[obstacle.kind].label.toLowerCase()}`);
    }
  }

  checkFarmer() {
    const turkey = this.turkey;
    if (this.farmer.blocks(this.turkeyWorldX)) {
      // Gus stands in the way: shove the turkey back, no life lost.
      turkey.x -= 120;
      this.renderer.addShake(6);
      this.audio.thud();
      return;
    }
    if (this.farmer.catches(this.turkeyWorldX)) {
      if (turkey.takeHit()) {
        this.audio.caughtSting();
        this.renderer.burstFeathers(turkey.x, turkey.y - 30, 20, ['#8a5a2b', '#d43d2a']);
        if (turkey.lives <= 0) {
          this.endRun(false, 'caught by Farmer Gus');
          return;
        }
        // A narrow escape: Gus stumbles and falls behind.
        this.farmer.x = this.turkeyWorldX - 520;
        this.farmer.state = 'patrol';
        this.farmer.stateTime = 0;
        this.banner = { text: 'SO CLOSE!', subtext: 'Gus grabbed a feather — keep running!', time: 0 };
      }
    }
  }

  // ---------- rendering ----------

  render() {
    const ctx = this.renderer.ctx;
    const time = this.time;
    this.renderer.clear();
    ctx.save();
    if (this.renderer.shake > 0) {
      ctx.translate((this.renderer.rand() - 0.5) * this.renderer.shake, (this.renderer.rand() - 0.5) * this.renderer.shake);
    }
    this.renderer.drawBackground(this.turkey.distance, time);

    if (this.state === 'title') {
      this.hud.drawTitle(ctx, time, this.audio.muted);
      ctx.restore();
      return;
    }

    const cameraX = this.cameraX;
    this.renderer.drawGate(ctx, cameraX, this.turkey.distance);
    for (const obstacle of this.world.obstacles) {
      this.renderer.drawObstacle(ctx, obstacle, cameraX, time);
    }
    for (const item of this.world.corn) {
      if (!item.taken) this.renderer.drawCorn(ctx, item, cameraX, time);
    }
    this.renderer.drawFarmer(ctx, this.farmer, cameraX, time);
    this.renderer.drawTurkey(ctx, this.turkey, time);
    this.renderer.drawParticles(ctx, cameraX);

    // Danger vignette as the farmer closes in.
    const gap = this.farmer.gapTo(this.turkeyWorldX);
    const closeness = Math.max(0, Math.min(1, 1 - gap / 500));
    if (this.state === 'playing') this.renderer.drawDangerVignette(ctx, closeness);

    this.hud.drawBar(ctx, this);
    if (this.state === 'playing') {
      this.hud.drawFarmerWarning(ctx, gap, time);
      if (this.turkey.hidden) this.hud.drawHiddenNote(ctx);
      if (this.banner) this.hud.drawBanner(ctx, this.banner.text, this.banner.subtext, this.banner.time);
    }
    if (this.state === 'paused') this.hud.drawPause(ctx);
    if (this.state === 'caught') this.hud.drawEnd(ctx, this, false);
    if (this.state === 'escaped') this.hud.drawEnd(ctx, this, true);
    ctx.restore();
  }

  // ---------- the loop ----------

  frame(now) {
    if (this.frozen) return;
    const dt = Math.min(0.05, (now - this.lastNow) / 1000 || FIXED_DT);
    this.lastNow = now;
    this.update(dt);
    this.render();
    this.input.endFrame();
    requestAnimationFrame((t) => this.frame(t));
  }

  // ---------- screenshot mode: scripted, seeded, frozen ----------

  // The autopilot plays like a decent player: runs right, jumps over
  // what is coming, dashes when the farmer is close. Deterministic:
  // same seed, same frame. With clumsy=true it never jumps — the turkey
  // trips over everything, which is how the caught shot is earned.
  //
  // Jump timing matters: the turkey jumps when an obstacle is about
  // 0.30 seconds away — late enough to land past it, early enough to
  // clear it. The trigger is a time, not a distance, because the turkey
  // closes on obstacles faster while he is still steering right.
  autopilotStep(dt, clumsy = false) {
    const turkey = this.turkey;
    turkey.stageBoost = this.stageIndex * TUNING.speedPerStage;
    const ahead = this.nearestObstacleAhead(260);
    const aheadSolid = this.nearestSolidAhead(260, 110);
    let move = 1;
    let jump = false;
    let dash = false;
    // How fast the turkey is closing on the world: scroll speed, plus
    // steering while he still has room to run right on the screen.
    const closing =
      turkey.speed + (turkey.x < TUNING.playerMaxX - 1 ? TUNING.playerMoveSpeed : 0);
    if (ahead && !clumsy) {
      const dist = ahead.x - this.turkeyWorldX;
      if (turkey.onGround) {
        // A thrown knife flies at the turkey too: judge it by its own
        // closing speed, or it arrives before the turkey leaves the ground.
        // An oven's blast reaches 50 px out of its door: jump for the
        // blast, not for the oven's body.
        let trigger = closing * 0.25;
        if (ahead.kind === 'knife') trigger = (closing + 330) * 0.25;
        if (ahead.kind === 'oven') trigger = closing * 0.25 + 50;
        if (dist < trigger) jump = true;
      } else if (turkey.jumpsUsed < turkey.maxJumps && turkey.vy > 0) {
        // The air flap is for solid ground ahead — or underfoot, while
        // landing on it — never for a knife that has already flown past:
        // a passing knife must not block it. Flap when the turkey's
        // fall will carry his feet below the obstacle's top by the time
        // he reaches it — not once he is already there.
        if (aheadSolid) {
          // An oven's danger starts at its blast, 50 px before its body.
          const solidDist =
            aheadSolid.kind === 'oven'
              ? aheadSolid.x - 50 - this.turkeyWorldX
              : aheadSolid.x - this.turkeyWorldX;
          const reachTime = Math.max(0, solidDist) / closing;
          const predictedFeet =
            turkey.y + turkey.vy * reachTime + 0.5 * GRAVITY * reachTime * reachTime;
          if (solidDist < closing * 0.35 && predictedFeet > aheadSolid.y + 18) {
            jump = true; // flap over the next obstacle while still in the air
          }
        }
        // A knife in the turkey's face while he is falling into its
        // flight line: flap up over it.
        if (!jump && ahead.kind === 'knife') {
          const centerY = turkey.y - 28;
          if (
            dist < (closing + 330) * 0.2 &&
            Math.abs(centerY - (GROUND_Y - 62)) < 70
          ) {
            jump = true;
          }
        }
      }
    }
    const gap = this.farmer.gapTo(this.turkeyWorldX);
    if (gap < 170 && turkey.canDash) dash = true;
    if (this.farmer.blocks(this.turkeyWorldX)) move = -1;
    turkey.update(dt, move, jump, dash, false, null);
    this.cameraX = turkey.distance * 10;
    this.world.generateUpTo(this.cameraX + CANVAS_W + 400, turkey.distance);
    this.world.update(dt, turkey.distance);
    this.world.prune(this.cameraX);
    const canSee = !turkey.hidden && gap < 700 && gap > -50;
    this.farmer.update(dt, this.turkeyWorldX, turkey, canSee, false, false, this.rng);
    const newStage = stageIndexAt(turkey.distance);
    if (newStage !== this.stageIndex) this.stageIndex = newStage;
    this.checkCollisions();
    this.checkFarmer();
    if (turkey.distance >= TUNING.escapeDistance) this.endRun(true, 'escaped through the forest gate');
  }

  nearestObstacleAhead(rangePx) {
    let best = null;
    let bestDist = Infinity;
    for (const obstacle of this.world.obstacles) {
      const d = obstacle.x - this.turkeyWorldX;
      if (d > -20 && d < rangePx && d < bestDist) {
        best = obstacle;
        bestDist = d;
      }
    }
    return best;
  }

  // The nearest solid obstacle ahead: fences, bales, pumpkins, puddles
  // and ovens. A thrown knife is not solid ground, so it is left out.
  // `behind` lets the caller count an obstacle the turkey is already
  // over: the air flap must fire while landing on one, not only before it.
  nearestSolidAhead(rangePx, behindPx = 20) {
    const solid = ['fence', 'haybale', 'pumpkin', 'puddle', 'oven'];
    let best = null;
    let bestDist = Infinity;
    for (const obstacle of this.world.obstacles) {
      if (!solid.includes(obstacle.kind)) continue;
      const d = obstacle.x - this.turkeyWorldX;
      if (d > -behindPx && d < rangePx && d < bestDist) {
        best = obstacle;
        bestDist = d;
      }
    }
    return best;
  }

  // Run the scripted shot, render one frame, freeze.
  runShot() {
    // Deterministic visuals: particles and screen shake use the seed.
    this.renderer.visualRng = makeRng(seed * 7919 + 13);
    if (shotMode === 'title') {
      this.state = 'title';
      this.time = 6.2;
      this.render();
      this.frozen = true;
      document.title = 'GOBBLE DASH — title';
      return;
    }
    this.startRun();
    // In shot mode the run uses the fixed seed, not a random one.
    this.rng = makeRng(seed);
    this.world = new World(this.rng);
    this.farmer.reset(0);
    this.turkey.reset();
    this.world.generateUpTo(CANVAS_W + 1600, 0);

    if (shotMode === 'play') {
      // 9.5 seconds of play: far enough for fences, corn, a chase.
      const steps = Math.floor(9.5 / FIXED_DT);
      for (let i = 0; i < steps; i++) {
        this.time += FIXED_DT;
        this.autopilotStep(FIXED_DT);
        if (this.state !== 'playing') break;
      }
      // A frozen frame shows no transient banner: the RUN! shout has
      // already faded by the time anyone looks at the picture.
      this.banner = null;
      // Gus belongs in the picture: if he has fallen too far behind to
      // be seen, he is chasing again, 430 px back — a real game state.
      if (this.farmer.gapTo(this.turkeyWorldX) > 430) {
        this.farmer.x = this.turkeyWorldX - 430;
        this.farmer.state = 'chase';
        this.farmer.stateTime = 0.5;
      }
      this.render();
    } else if (shotMode === 'caught') {
      // A clumsy turkey that never jumps: he trips over fences and
      // pumpkins, stumbles, and Gus catches him three times.
      const steps = Math.floor(60 / FIXED_DT);
      for (let i = 0; i < steps; i++) {
        this.time += FIXED_DT;
        this.autopilotStep(FIXED_DT, true);
        if (this.state === 'caught') break;
      }
      if (this.state !== 'caught') {
        // Safety net: the run is over either way for the screenshot.
        this.turkey.lives = 0;
        this.endRun(false, 'caught by Farmer Gus');
      }
      this.render();
    } else if (shotMode === 'escaped') {
      // Start 40 metres from the gate and sprint home.
      this.turkey.distance = TUNING.escapeDistance - 40;
      this.turkey.score = 1840;
      this.turkey.corn = 47;
      this.turkey.feathers = 2;
      this.stageIndex = 2;
      this.cameraX = this.turkey.distance * 10;
      this.world.generateUpTo(this.cameraX + CANVAS_W + 400, this.turkey.distance);
      const steps = Math.floor(6 / FIXED_DT);
      for (let i = 0; i < steps; i++) {
        this.time += FIXED_DT;
        this.autopilotStep(FIXED_DT);
        if (this.state === 'escaped') break;
      }
      // Pull the camera back a little so the forest gate — the finish
      // line Tom just crossed — shows at the left of the frame.
      this.cameraX = Math.max(0, this.turkey.distance * 10 - 200);
      this.render();
    }
    this.frozen = true;
    document.title = `GOBBLE DASH — ${shotMode}`;
  }
}

const game = new Game();
window.__game = game;

if (shotMode) {
  game.runShot();
} else {
  game.lastNow = performance.now();
  requestAnimationFrame((t) => game.frame(t));
}
