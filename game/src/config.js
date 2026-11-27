// GOBBLE DASH — a turkey's Thanksgiving escape.
// config.js — every tuning number, palette colour and stage definition in
// one place, so the rest of the game reads like a recipe, not a spreadsheet.

export const GAME_NAME = 'GOBBLE DASH';
export const GAME_TAGLINE = "A turkey's Thanksgiving escape";
export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const GROUND_Y = 600; // y of the ground line on the 1280x720 canvas
export const GRAVITY = 2400; // px / s^2
export const JUMP_VELOCITY = -960; // px / s
export const FIXED_DT = 1 / 60;

// The escape route: three stages, then the forest gate and freedom.
export const STAGES = [
  {
    id: 'farmyard',
    name: 'The Farmyard',
    from: 0,
    to: 600,
    skyTop: '#f7b733',
    skyBottom: '#fde8b0',
    ground: '#b5773a',
    grass: '#7fae4c',
    hint: 'Run! Farmer Gus is after you!',
  },
  {
    id: 'farmhouse',
    name: 'The Farmhouse',
    from: 600,
    to: 1200,
    skyTop: '#e8823a',
    skyBottom: '#f9d976',
    ground: '#8a5a2e',
    grass: '#6d9a3f',
    hint: 'Mind the knives — and the mud!',
  },
  {
    id: 'kitchen',
    name: 'The Kitchen',
    from: 1200,
    to: 1800,
    skyTop: '#c65d21',
    skyBottom: '#f2a65a',
    ground: '#6b4226',
    grass: '#5d8438',
    hint: 'The oven is hot. The knife is sharper!',
  },
];

// Autumn palette shared by every drawing routine.
export const PALETTE = {
  turkeyBody: '#8a5a2b',
  turkeyWing: '#6e4520',
  turkeyHead: '#c98a4b',
  turkeyWattle: '#d43d2a',
  turkeyBeak: '#f2a007',
  turkeyTail: ['#b5773a', '#d43d2a', '#f2a007', '#7fae4c'],
  farmerShirt: '#3e6fb0',
  farmerOveralls: '#2e4a6e',
  farmerHat: '#e8c85a',
  farmerSkin: '#e8b98a',
  corn: '#ffd23f',
  featherGold: '#ffcf3f',
  danger: '#d43d2a',
  cream: '#fff6e0',
  ink: '#3a2412',
};

export const TUNING = {
  baseRunSpeed: 235, // px/s of world scroll at stage 1
  speedPerStage: 45, // extra px/s per later stage
  playerMoveSpeed: 175, // px/s left/right on top of the scroll
  playerMinX: 140, // how far left the turkey may run on screen
  playerMaxX: 960, // how far right the turkey may run on screen
  dashSpeed: 520, // px/s while dashing
  dashTime: 0.28, // seconds a dash lasts
  dashCooldown: 2.2, // seconds before the next dash
  hideTimeMax: 3.0, // seconds a turkey may stay hidden in one haystack
  farmerBaseSpeed: 205, // px/s, stage 1 patrol
  farmerChaseBonus: 45, // extra px/s while the farmer can see the turkey
  farmerSearchTime: 2.4, // seconds the farmer pokes a haystack
  catchDistance: 46, // px gap at which the farmer grabs the turkey
  lives: 3,
  maxLives: 4,
  cornScore: 10,
  featherScore: 100,
  stageBonus: 500,
  escapeDistance: 1800, // metres to the forest gate
  invincibleTime: 1.6, // seconds of grace after a hit
  obstacleGapMin: 260, // px between spawned obstacles (stage 1)
  obstacleGapMax: 470,
  cornGapMin: 130,
  cornGapMax: 320,
};

// Points the turkey can stand on: the ground, and the top of a hay bale.
export function stageAt(distance) {
  for (const stage of STAGES) {
    if (distance >= stage.from && distance < stage.to) return stage;
  }
  return STAGES[STAGES.length - 1];
}

export function stageIndexAt(distance) {
  for (let i = 0; i < STAGES.length; i++) {
    if (distance >= STAGES[i].from && distance < STAGES[i].to) return i;
  }
  return STAGES.length - 1;
}
