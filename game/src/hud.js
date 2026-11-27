// hud.js — everything drawn on top of the world: the HUD (score,
// distance, lives, stage, dash meter, farmer-proximity warning), the
// banners that shout SPOTTED! or STAGE 2, and the title, pause and end
// screens with their buttons. Buttons are plain rectangles so the main
// loop can hit-test them with the mouse.

import { CANVAS_W, CANVAS_H, GAME_NAME, GAME_TAGLINE, PALETTE, STAGES, TUNING } from './config.js';

export const BUTTONS = {
  start: { x: CANVAS_W / 2 - 130, y: 520, w: 260, h: 64 },
  restart: { x: CANVAS_W / 2 - 130, y: 540, w: 260, h: 64 },
  menu: { x: CANVAS_W / 2 - 130, y: 620, w: 260, h: 56 },
  resume: { x: CANVAS_W / 2 - 130, y: 330, w: 260, h: 64 },
  sound: { x: CANVAS_W - 116, y: 16, w: 100, h: 40 },
};

function drawButton(ctx, rect, label, highlighted, fontSize = 26) {
  ctx.fillStyle = highlighted ? '#f2a007' : PALETTE.danger;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#fff6e0';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.font = `bold ${fontSize}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(58, 36, 18, 0.82)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#f2a007';
  ctx.lineWidth = 3;
  ctx.stroke();
}

export class Hud {
  drawBar(ctx, game) {
    const turkey = game.turkey;
    const stage = STAGES[game.stageIndex];
    // Top bar.
    ctx.fillStyle = 'rgba(58, 36, 18, 0.78)';
    ctx.fillRect(0, 0, CANVAS_W, 64);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${turkey.score}`, 20, 40);
    ctx.fillText(`${Math.floor(turkey.distance)} m`, 300, 40);
    ctx.fillText(stage.name, 480, 40);
    // Lives as little turkey feathers.
    for (let i = 0; i < TUNING.maxLives; i++) {
      const x = 760 + i * 34;
      const y = 32;
      ctx.fillStyle = i < turkey.lives ? PALETTE.turkeyWattle : 'rgba(255, 246, 224, 0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y, 8, 14, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dash meter.
    ctx.fillStyle = 'rgba(255, 246, 224, 0.25)';
    roundRect(ctx, 920, 22, 150, 18, 9);
    ctx.fill();
    ctx.fillStyle = turkey.canDash ? '#7fae4c' : '#f2a007';
    roundRect(ctx, 920, 22, 150 * turkey.dashFraction, 18, 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('DASH', 922, 56);
    // Corn count.
    ctx.fillStyle = PALETTE.corn;
    ctx.beginPath();
    ctx.ellipse(1092, 32, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText(`x ${turkey.corn}`, 1106, 40);
    // Mute button.
    drawButton(ctx, BUTTONS.sound, game.audio.muted ? 'MUTED' : 'SOUND', false, 19);
  }

  // "FARMER CLOSE!" warning that grows as Gus nears.
  drawFarmerWarning(ctx, gap, time) {
    if (gap > 420) return;
    const urgency = 1 - gap / 420;
    const alpha = 0.55 + urgency * 0.45;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = PALETTE.danger;
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    const bob = Math.sin(time * 8) * 3;
    ctx.fillText('FARMER CLOSE!', CANVAS_W / 2, 110 + bob);
    ctx.restore();
  }

  drawBanner(ctx, text, subtext, time) {
    const alpha = Math.max(0, 1 - time * 0.4);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(58, 36, 18, 0.9)';
    ctx.lineWidth = 8;
    ctx.strokeText(text, CANVAS_W / 2, 260);
    ctx.fillText(text, CANVAS_W / 2, 260);
    if (subtext) {
      ctx.font = 'bold 26px Georgia, serif';
      ctx.strokeText(subtext, CANVAS_W / 2, 306);
      ctx.fillText(subtext, CANVAS_W / 2, 306);
    }
    ctx.restore();
  }

  drawHiddenNote(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(58, 36, 18, 0.8)';
    roundRect(ctx, CANVAS_W / 2 - 190, 640, 380, 44, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIDDEN in the hay — hold still!', CANVAS_W / 2, 669);
    ctx.restore();
  }

  drawTitle(ctx, time, muted) {
    // Warm autumn curtain over a quiet farm.
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    grad.addColorStop(0, '#f7b733');
    grad.addColorStop(1, '#e8823a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#7fae4c';
    ctx.beginPath();
    ctx.ellipse(640, 760, 700, 180, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    // Title.
    ctx.save();
    ctx.textAlign = 'center';
    const bounce = Math.sin(time * 2) * 6;
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 92px Georgia, serif';
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = 10;
    ctx.strokeText(GAME_NAME, CANVAS_W / 2, 190 + bounce);
    ctx.fillText(GAME_NAME, CANVAS_W / 2, 190 + bounce);
    ctx.font = 'italic bold 34px Georgia, serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(GAME_TAGLINE, CANVAS_W / 2, 244);
    ctx.restore();
    // The story, in three lines.
    drawPanel(ctx, CANVAS_W / 2 - 330, 280, 660, 150);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Thanksgiving morning. Farmer Gus has picked', CANVAS_W / 2, 318);
    ctx.fillText('his dinner — YOU. Run from the farmyard,', CANVAS_W / 2, 352);
    ctx.fillText('through the farmhouse, past the oven...', CANVAS_W / 2, 386);
    ctx.fillText('and out the forest gate to freedom!', CANVAS_W / 2, 420 - 6);
    // Controls.
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('← → run    SPACE jump    ↓ hide in hay    SHIFT dash    P pause    M sound', CANVAS_W / 2, 478);
    ctx.fillText('Dodge fences, pumpkins, knives and the oven. Grab corn. Do not get caught!', CANVAS_W / 2, 508 - 4);
    drawButton(ctx, BUTTONS.start, 'START THE ESCAPE', true);
    ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
    ctx.font = '16px Georgia, serif';
    ctx.fillText(muted ? 'Sound: OFF (press M)' : 'Sound: ON (press M)', CANVAS_W / 2, 612);
    ctx.fillText('An original game — art, music and sounds made for this bounty.', CANVAS_W / 2, 640);
  }

  drawPause(ctx) {
    ctx.fillStyle = 'rgba(30, 18, 8, 0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    drawPanel(ctx, CANVAS_W / 2 - 260, 220, 520, 260);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', CANVAS_W / 2, 300);
    ctx.font = '22px Georgia, serif';
    ctx.fillText('The turkey catches his breath...', CANVAS_W / 2, 344);
    drawButton(ctx, BUTTONS.resume, 'KEEP RUNNING', true);
  }

  // One end screen for both fates, with the numbers that matter.
  drawEnd(ctx, game, escaped) {
    const turkey = game.turkey;
    ctx.fillStyle = escaped ? 'rgba(40, 90, 40, 0.55)' : 'rgba(60, 15, 8, 0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    drawPanel(ctx, CANVAS_W / 2 - 330, 110, 660, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = escaped ? '#a8e07a' : '#ff9a7a';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText(escaped ? 'ESCAPED!' : 'CAUGHT!', CANVAS_W / 2, 200);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillText(
      escaped
        ? 'Tom slips through the forest gate — no dinner today, Gus!'
        : 'Farmer Gus has his dinner... this time. Run again, Tom!',
      CANVAS_W / 2,
      248,
    );
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText(`SCORE  ${turkey.score}`, CANVAS_W / 2, 320);
    ctx.font = '24px Georgia, serif';
    ctx.fillText(`Distance escaped: ${Math.floor(turkey.distance)} m of 1800 m`, CANVAS_W / 2, 362);
    ctx.fillText(`Corn collected: ${turkey.corn}    Golden feathers: ${turkey.feathers}`, CANVAS_W / 2, 398);
    ctx.fillText(`Best score this visit: ${game.bestScore}`, CANVAS_W / 2, 434);
    drawButton(ctx, BUTTONS.restart, 'RUN AGAIN', true);
  }
}
