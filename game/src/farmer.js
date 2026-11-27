// farmer.js — Farmer Gus, the hunter. He is not a wall that scrolls at
// a fixed speed: he watches, chases, searches and corners.
//
//   PATROL — the turkey is hidden or far: Gus strolls, looking around.
//   CHASE  — Gus can see the turkey: he runs, faster every stage, and
//            shouts "SPOTTED!" the moment the chase begins.
//   SEARCH — the turkey ducked into a hay bale: Gus stops at the bale,
//            pokes it with his pitchfork for a while, then gives up and
//            patrols on. A hidden turkey can slip out the far side.
//   CORNER — in the kitchen, when the turkey is close to the oven, Gus
//            sometimes cuts ahead through the back door and waits by the
//            gate: the turkey must dash past him or hide until he leaves.
//
// The farmer's position is a world x, like the turkey's. When the gap
// between them closes to the catch distance, the run is over.

import { TUNING } from './config.js';

export const FARMER_STATES = {
  PATROL: 'patrol',
  CHASE: 'chase',
  SEARCH: 'search',
  CORNER: 'corner',
};

export class Farmer {
  constructor() {
    this.reset(0);
  }

  reset(distance) {
    this.x = -420; // world x, behind the turkey's start
    this.state = FARMER_STATES.PATROL;
    this.stateTime = 0;
    this.searchTarget = null; // the hay bale being poked
    this.cornerWait = 0;
    this.spottedAt = -1;
    this.walkPhase = 0;
    this.facingRight = true;
    this.distance = distance;
  }

  get speed() {
    const stage = Math.min(2, Math.floor(this.distance / 600));
    const base = TUNING.farmerBaseSpeed + stage * 18;
    if (this.state === FARMER_STATES.CHASE) return base + TUNING.farmerChaseBonus;
    if (this.state === FARMER_STATES.CORNER) return base + 30;
    if (this.state === FARMER_STATES.SEARCH) return 0;
    return base * 0.55;
  }

  // canSee: the turkey is out in the open and within sight range.
  // turkeyHidden: the turkey is inside a hay bale right now.
  // nearOven: the turkey is in the kitchen near an oven (corner chance).
  // turkeyWorldX is the turkey's x in world coordinates (camera + screen x).
  update(dt, turkeyWorldX, turkey, canSee, turkeyHidden, nearOven, rng) {
    this.stateTime += dt;
    this.distance = turkey.distance;

    if (this.state === FARMER_STATES.SEARCH) {
      // Poke the hay bale, then give up and walk on.
      if (this.stateTime >= TUNING.farmerSearchTime) {
        this.state = FARMER_STATES.PATROL;
        this.stateTime = 0;
        this.searchTarget = null;
      }
      return;
    }

    if (this.state === FARMER_STATES.CORNER) {
      this.cornerWait -= dt;
      if (this.cornerWait <= 0 || turkeyHidden) {
        this.state = FARMER_STATES.PATROL;
        this.stateTime = 0;
      }
      return;
    }

    if (turkeyHidden && this.state === FARMER_STATES.CHASE) {
      // The turkey vanished mid-chase: Gus stops and searches the bale.
      this.state = FARMER_STATES.SEARCH;
      this.stateTime = 0;
      this.searchTarget = turkey.hideSpot;
      return;
    }

    if (canSee && this.state !== FARMER_STATES.CHASE) {
      this.state = FARMER_STATES.CHASE;
      this.stateTime = 0;
      this.spottedAt = turkey.distance;
    } else if (!canSee && this.state === FARMER_STATES.CHASE && this.stateTime > 1.2) {
      // Lost sight for a while: back to a stroll.
      this.state = FARMER_STATES.PATROL;
      this.stateTime = 0;
    }

    // In the kitchen, Gus sometimes slips through the back door to cut
    // the turkey off ahead — only when the turkey is well ahead of him.
    if (
      nearOven &&
      this.state === FARMER_STATES.CHASE &&
      turkeyWorldX - this.x > 420 &&
      rng() < dt * 0.25
    ) {
      this.state = FARMER_STATES.CORNER;
      this.stateTime = 0;
      this.cornerWait = 2.6;
      this.x = turkeyWorldX + 320; // ahead of the turkey, by the gate side
      return;
    }

    let moveSpeed = this.speed;
    if (this.state === FARMER_STATES.PATROL) {
      // Gus jogs to keep the turkey in sight when he falls far behind,
      // so the threat never just scrolls off the screen.
      const gap = turkeyWorldX - this.x;
      if (gap > 550) moveSpeed = Math.max(moveSpeed, turkey.speed * 0.92);
    }
    this.x += moveSpeed * dt;
    this.walkPhase += dt * moveSpeed * 0.045;
  }
  // Distance in pixels between Gus and the turkey, along the ground.
  gapTo(turkeyWorldX) {
    return turkeyWorldX - this.x;
  }

  // True when Gus is close enough to grab the turkey.
  catches(turkeyWorldX) {
    return this.state !== FARMER_STATES.SEARCH && this.gapTo(turkeyWorldX) <= TUNING.catchDistance;
  }

  // True when Gus stands in front of the turkey, blocking the way.
  blocks(turkeyWorldX) {
    return this.state === FARMER_STATES.CORNER && this.x > turkeyWorldX && this.x - turkeyWorldX < 120;
  }
}
