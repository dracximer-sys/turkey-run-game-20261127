// turkey.js — Tom the turkey, the player. He runs, jumps, dashes and
// hides. His position is a world x (the camera scrolls with him) plus a
// height above the ground while jumping. Lives, score and distance live
// here too, because they are all things the turkey carries with him.
//
//   run   — the world scrolls; the turkey steers left and right.
//   jump  — one jump, with a little coyote time so it feels fair.
//   dash  — a short burst of speed with a cooldown, shown on the HUD.
//   hide  — duck into a hay bale; invisible to the farmer, but the
//           farmer comes to poke the bale, so do not stay too long.

import { GRAVITY, GROUND_Y, JUMP_VELOCITY, TUNING } from './config.js';

export class Turkey {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = 320; // screen x: the turkey steers inside his band of the screen
    // while the world scrolls past (world x = cameraX + this.x).
    this.y = GROUND_Y; // feet y; rises while jumping
    this.vy = 0;
    this.onGround = true;
    this.coyote = 0; // seconds of grace after leaving the ground
    this.jumpsUsed = 0; // a turkey may flap twice: jump, then one air jump
    this.maxJumps = 2;
    this.facingRight = true;
    this.lives = TUNING.lives;
    this.score = 0;
    this.distance = 0; // metres escaped
    this.corn = 0;
    this.feathers = 0;
    this.hidden = false;
    this.hideSpot = null;
    this.hideTime = 0;
    this.dashTime = 0;
    this.dashCooldown = 0;
    this.invincible = 0;
    this.stumble = 0; // seconds of slowed running after a hit
    this.stageBoost = 0; // extra run speed from the current stage
    this.runPhase = 0;
    this.flapPhase = 0;
  }

  get width() {
    return 64;
  }

  // The hitbox is narrower than the drawing: feathers and tail do not
  // count, so landing on an obstacle's edge is forgiving.
  get hitWidth() {
    return 44;
  }

  get height() {
    return 56;
  }

  get speed() {
    const base = TUNING.baseRunSpeed + this.stageBoost;
    if (this.dashTime > 0) return TUNING.dashSpeed;
    if (this.stumble > 0) return base * 0.45;
    return base;
  }

  get canDash() {
    return this.dashCooldown <= 0 && this.dashTime <= 0;
  }

  get dashFraction() {
    return this.dashCooldown <= 0 ? 1 : 1 - this.dashCooldown / TUNING.dashCooldown;
  }

  jump() {
    if (this.onGround || this.coyote > 0) {
      this.vy = JUMP_VELOCITY;
      this.onGround = false;
      this.coyote = 0;
      this.jumpsUsed = 1;
      this.flapPhase = 0;
      return true;
    }
    // One flap in the air: a second jump, a little weaker.
    if (this.jumpsUsed < this.maxJumps) {
      this.vy = JUMP_VELOCITY * 0.92;
      this.jumpsUsed += 1;
      this.flapPhase = 0;
      return true;
    }
    return false;
  }

  dash() {
    if (!this.canDash) return false;
    this.dashTime = TUNING.dashTime;
    this.dashCooldown = TUNING.dashCooldown;
    return true;
  }

  // Duck into a hay bale. Returns true when the turkey is now hidden.
  hideIn(spot) {
    if (!spot || !this.onGround) return false;
    this.hidden = true;
    this.hideSpot = spot;
    this.hideTime = 0;
    return true;
  }

  comeOut() {
    this.hidden = false;
    this.hideSpot = null;
    this.hideTime = 0;
  }

  addScore(points) {
    this.score += points;
  }

  collectCorn(golden) {
    this.corn += 1;
    if (golden) {
      this.feathers += 1;
      this.addScore(TUNING.featherScore);
    } else {
      this.addScore(TUNING.cornScore);
    }
  }

  // A hit costs a life and knocks the turkey back a little.
  takeHit() {
    if (this.invincible > 0) return false;
    this.lives -= 1;
    this.invincible = TUNING.invincibleTime;
    this.stumble = 0.9;
    this.x -= 60;
    return true;
  }

  update(dt, move, wantsJump, wantsDash, wantsHide, hideSpot) {
    if (this.invincible > 0) this.invincible -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.dashTime > 0) this.dashTime -= dt;
    if (this.stumble > 0) this.stumble -= dt;

    if (this.hidden) {
      this.hideTime += dt;
      if (this.hideTime > TUNING.hideTimeMax || wantsHide === false) {
        this.comeOut();
      }
      // A hidden turkey does not run: the world scrolls past slowly.
      this.distance += 0;
      return;
    }

    if (wantsJump) this.jump();
    if (wantsDash) this.dash();

    // Steering: the turkey runs right with the world, and can edge left
    // or right inside his band of the screen.
    const steer = move * TUNING.playerMoveSpeed;
    this.x += steer * dt;
    if (this.x < TUNING.playerMinX) this.x = TUNING.playerMinX;
    if (this.x > TUNING.playerMaxX) this.x = TUNING.playerMaxX;
    if (move !== 0) this.facingRight = move > 0;

    // Gravity and landing.
    if (!this.onGround) {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      this.flapPhase += dt * 14;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
        this.jumpsUsed = 0;
      }
    } else {
      this.coyote = 0.12;
    }
    if (this.coyote > 0) this.coyote -= dt;

    this.runPhase += dt * (this.speed / 28);
    this.distance += (this.speed * dt) / 10; // 10 px = 1 metre

    if (wantsHide && hideSpot) this.hideIn(hideSpot);
  }
}
