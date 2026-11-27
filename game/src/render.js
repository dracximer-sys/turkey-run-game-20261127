// render.js — every pixel of the game, drawn by hand on the canvas:
// the turkey, Farmer Gus, the farmyard, the farmhouse, the kitchen,
// the oven, the carving knife and the autumn sky. No images are loaded;
// the art is code, so it can never fail to arrive.
//
// The world scrolls left while the turkey mostly stays put: screen x is
// world x minus the camera, and the camera follows the turkey.

import { CANVAS_W, CANVAS_H, GROUND_Y, PALETTE, stageAt } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = []; // {x, y, vx, vy, life, size, color, kind}
    this.shake = 0;
    this.visualRng = null; // set in screenshot mode: deterministic particles
  }

  // Random numbers for visuals: seeded in screenshot mode, Math.random
  // in live play. Gameplay randomness never uses this.
  rand() {
    return this.visualRng ? this.visualRng() : Math.random();
  }

  addShake(amount) {
    this.shake = Math.max(this.shake, amount);
  }

  burstFeathers(x, y, count, colors) {
    for (let i = 0; i < count; i++) {
      const angle = this.rand() * Math.PI * 2;
      const speed = 60 + this.rand() * 180;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 120,
        life: 0.9 + this.rand() * 0.6,
        size: 4 + this.rand() * 6,
        color: colors[i % colors.length],
        kind: 'feather',
      });
    }
  }

  burstConfetti(x, y, count) {
    const colors = ['#d43d2a', '#f2a007', '#7fae4c', '#ffd23f', '#3e6fb0'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (this.rand() - 0.5) * 300,
        y: y - this.rand() * 120,
        vx: (this.rand() - 0.5) * 120,
        vy: 40 + this.rand() * 120,
        life: 2 + this.rand(),
        size: 5 + this.rand() * 5,
        color: colors[i % colors.length],
        kind: 'confetti',
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.kind === 'feather' ? 320 * dt : 60 * dt;
      p.vx *= 1 - 1.6 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
  }

  // ---------- background ----------

  drawBackground(distance, time) {
    const ctx = this.ctx;
    const stage = stageAt(distance);
    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    grad.addColorStop(0, stage.skyTop);
    grad.addColorStop(1, stage.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    this.drawSun(ctx, time);
    this.drawClouds(ctx, distance, time);
    this.drawHills(ctx, distance, stage);
    this.drawBackdrop(ctx, distance, stage);
    this.drawGround(ctx, distance, stage);
  }

  drawSun(ctx, time) {
    const x = 1080 + Math.sin(time * 0.05) * 12;
    const y = 96;
    const glow = ctx.createRadialGradient(x, y, 10, x, y, 90);
    glow.addColorStop(0, 'rgba(255, 236, 160, 0.95)');
    glow.addColorStop(1, 'rgba(255, 236, 160, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 90, y - 90, 180, 180);
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  drawClouds(ctx, distance, time) {
    ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
    for (let i = 0; i < 5; i++) {
      const baseX = i * 340 + 60;
      const x = ((baseX - distance * 2 - time * 8) % 1500 + 1500) % 1500 - 110;
      const y = 70 + (i % 3) * 46;
      // One path per puff: arcs joined in a single path leave wedges.
      for (const [dx, dy, rx, ry] of [[0, 0, 62, 20], [40, 6, 44, 16], [-42, 7, 40, 15]]) {
        ctx.beginPath();
        ctx.ellipse(x + dx, y + dy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawHills(ctx, distance, stage) {
    ctx.fillStyle = stage.grass;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 4; i++) {
      const x = ((i * 520 - distance * 4) % 2100 + 2100) % 2100 - 260;
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y + 10, 420, 90, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // The farm's buildings, sliding past in the distance.
  drawBackdrop(ctx, distance, stage) {
    const scroll = distance * 10;
    if (stage.id === 'farmyard') {
      this.drawBarn(ctx, 300 - ((scroll * 0.4) % 1400), 430);
      this.drawBarn(ctx, 300 - ((scroll * 0.4 + 700) % 1400), 450);
      this.drawTree(ctx, 900 - ((scroll * 0.6) % 1100), 470, 1);
      this.drawTree(ctx, 300 - ((scroll * 0.6 + 500) % 1100), 490, 0.8);
    } else if (stage.id === 'farmhouse') {
      this.drawFarmhouse(ctx, 340 - ((scroll * 0.4) % 1300), 400);
      this.drawTree(ctx, 1000 - ((scroll * 0.6) % 1000), 470, 1.1);
      this.drawFenceLine(ctx, distance);
    } else {
      this.drawKitchenWall(ctx, distance);
    }
  }

  drawBarn(ctx, x, y) {
    if (x < -260 || x > CANVAS_W + 60) return;
    ctx.fillStyle = '#a83c2a';
    ctx.fillRect(x, y, 220, 150);
    ctx.beginPath();
    ctx.moveTo(x - 14, y);
    ctx.lineTo(x + 110, y - 70);
    ctx.lineTo(x + 234, y);
    ctx.closePath();
    ctx.fillStyle = '#7e2c1e';
    ctx.fill();
    ctx.fillStyle = '#f6e7c8';
    ctx.fillRect(x + 78, y + 62, 64, 88);
    ctx.strokeStyle = '#7e2c1e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 78, y + 62);
    ctx.lineTo(x + 142, y + 150);
    ctx.moveTo(x + 142, y + 62);
    ctx.lineTo(x + 78, y + 150);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(x + 30, y + 30, 34, 34);
    ctx.fillRect(x + 156, y + 30, 34, 34);
  }

  drawFarmhouse(ctx, x, y) {
    if (x < -320 || x > CANVAS_W + 60) return;
    ctx.fillStyle = '#f2e3c2';
    ctx.fillRect(x, y, 280, 170);
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.moveTo(x - 16, y);
    ctx.lineTo(x + 140, y - 64);
    ctx.lineTo(x + 296, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3e6fb0';
    for (let i = 0; i < 3; i++) ctx.fillRect(x + 30 + i * 84, y + 40, 44, 52);
    ctx.fillStyle = '#6e4520';
    ctx.fillRect(x + 122, y + 92, 56, 78);
    ctx.fillStyle = '#d43d2a';
    ctx.fillRect(x + 200, y - 96, 26, 60);
  }

  drawTree(ctx, x, y, scale) {
    if (x < -160 || x > CANVAS_W + 80) return;
    ctx.fillStyle = '#6e4520';
    ctx.fillRect(x - 8 * scale, y - 60 * scale, 16 * scale, 60 * scale);
    // One path per circle: arcs joined in a single path leave wedges.
    ctx.fillStyle = '#c65d21';
    for (const [dx, dy, r] of [[0, -90, 52], [-38, -60, 34], [38, -60, 34]]) {
      ctx.beginPath();
      ctx.arc(x + dx * scale, y + dy * scale, r * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2a007';
    for (const [dx, dy, r] of [[-20, -100, 10], [24, -76, 9]]) {
      ctx.beginPath();
      ctx.arc(x + dx * scale, y + dy * scale, r * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawFenceLine(ctx, distance) {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 6;
    const off = (distance * 10) % 120;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 34);
    ctx.lineTo(CANVAS_W, GROUND_Y - 34);
    ctx.moveTo(0, GROUND_Y - 14);
    ctx.lineTo(CANVAS_W, GROUND_Y - 14);
    ctx.stroke();
    for (let x = -off; x < CANVAS_W + 120; x += 120) {
      ctx.fillStyle = '#6e4520';
      ctx.fillRect(x, GROUND_Y - 52, 10, 52);
    }
  }

  // Inside the kitchen: tiled wall, a window, hanging pans.
  drawKitchenWall(ctx, distance) {
    ctx.fillStyle = '#e8d9b8';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);
    ctx.strokeStyle = 'rgba(120, 80, 40, 0.25)';
    ctx.lineWidth = 2;
    for (let y = 0; y < GROUND_Y; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }
    for (let x = -((distance * 10) % 96); x < CANVAS_W; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, GROUND_Y);
      ctx.stroke();
    }
    // Window with the farm outside.
    ctx.fillStyle = '#7fb3d9';
    roundRect(ctx, 880, 90, 260, 190, 12);
    ctx.fill();
    ctx.fillStyle = '#fde8b0';
    ctx.beginPath();
    ctx.arc(1060, 150, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fae4c';
    ctx.fillRect(880, 220, 260, 60);
    ctx.strokeStyle = '#6e4520';
    ctx.lineWidth = 8;
    ctx.strokeRect(880, 90, 260, 190);
    ctx.beginPath();
    ctx.moveTo(1010, 90);
    ctx.lineTo(1010, 280);
    ctx.moveTo(880, 185);
    ctx.lineTo(1140, 185);
    ctx.stroke();
    // Hanging pans.
    ctx.strokeStyle = '#4a4a4a';
    ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      const x = 150 + i * 130;
      ctx.beginPath();
      ctx.arc(x, 150, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, 116);
      ctx.lineTo(x, 84);
      ctx.stroke();
    }
  }

  drawGround(ctx, distance, stage) {
    ctx.fillStyle = stage.ground;
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
    ctx.fillStyle = stage.grass;
    ctx.fillRect(0, GROUND_Y, CANVAS_W, 14);
    // Scattered autumn leaves, seeded by distance so they stay put.
    const off = (distance * 10) % 90;
    ctx.fillStyle = '#d43d2a';
    for (let i = 0; i < 14; i++) {
      const x = ((i * 173 - off) % 1400 + 1400) % 1400 - 60;
      const y = GROUND_Y + 26 + ((i * 37) % 78);
      ctx.beginPath();
      ctx.ellipse(x, y, 9, 5, (i % 5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2a007';
    for (let i = 0; i < 10; i++) {
      const x = ((i * 211 - off) % 1400 + 1400) % 1400 - 60;
      const y = GROUND_Y + 34 + ((i * 53) % 70);
      ctx.beginPath();
      ctx.ellipse(x, y, 7, 4, (i % 4) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---------- entities ----------

  // Tom the turkey, drawn facing right (or left, mirrored).
  drawTurkey(ctx, turkey, time) {
    const x = turkey.x;
    const y = turkey.y;
    if (turkey.hidden) {
      // Only a tail feather pokes out of the hay bale.
      ctx.save();
      ctx.translate(x, GROUND_Y - 8);
      ctx.rotate(-0.5);
      ctx.fillStyle = PALETTE.turkeyTail[0];
      ctx.beginPath();
      ctx.ellipse(0, -16, 8, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    const bob = turkey.onGround ? Math.sin(turkey.runPhase * 2) * 3 : 0;
    const blink = turkey.invincible > 0 && Math.floor(time * 14) % 2 === 0;
    ctx.save();
    ctx.translate(x, y + bob);
    // Drawn 1.3x life size so Tom reads at a glance when the picture
    // is shrunk; the hitbox stays the same, only the drawing grows.
    ctx.scale(1.3, 1.3);
    if (!turkey.facingRight) ctx.scale(-1, 1);
    if (blink) ctx.globalAlpha = 0.35;

    // Tail fan.
    for (let i = 0; i < 5; i++) {
      const angle = -0.9 + i * 0.45;
      ctx.save();
      ctx.translate(-26, -26);
      ctx.rotate(angle);
      ctx.fillStyle = PALETTE.turkeyTail[i % PALETTE.turkeyTail.length];
      ctx.beginPath();
      ctx.ellipse(0, -22, 9, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Body.
    ctx.fillStyle = PALETTE.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(0, -24, 30, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing, flapping while jumping.
    const flap = turkey.onGround ? Math.sin(turkey.runPhase * 2) * 0.2 : Math.sin(turkey.flapPhase) * 0.7;
    ctx.save();
    ctx.translate(-4, -24);
    ctx.rotate(flap - 0.3);
    ctx.fillStyle = PALETTE.turkeyWing;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Legs, running.
    const legSwing = turkey.onGround ? Math.sin(turkey.runPhase * 2) * 10 : 6;
    ctx.strokeStyle = '#f2a007';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(-6 + legSwing, 0);
    ctx.moveTo(8, -4);
    ctx.lineTo(8 - legSwing, 0);
    ctx.stroke();
    // Head and neck.
    ctx.fillStyle = PALETTE.turkeyHead;
    ctx.beginPath();
    ctx.ellipse(24, -52, 11, 17, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(30, -66, 11, 0, Math.PI * 2);
    ctx.fill();
    // Beak.
    ctx.fillStyle = PALETTE.turkeyBeak;
    ctx.beginPath();
    ctx.moveTo(38, -68);
    ctx.lineTo(52, -63);
    ctx.lineTo(38, -59);
    ctx.closePath();
    ctx.fill();
    // Wattle.
    ctx.fillStyle = PALETTE.turkeyWattle;
    ctx.beginPath();
    ctx.ellipse(38, -56, 4, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Eye, wide with panic.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(32, -70, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(33.5, -70, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Farmer Gus, with his straw hat, overalls and pitchfork.
  drawFarmer(ctx, farmer, cameraX, time) {
    const x = farmer.x - cameraX;
    const y = GROUND_Y;
    if (x < -160 || x > CANVAS_W + 160) return;
    const stepping = Math.sin(farmer.walkPhase * 2) * 8;
    const hunting = farmer.state === 'chase' || farmer.state === 'corner';
    ctx.save();
    ctx.translate(x, y);
    if (!farmer.facingRight) ctx.scale(-1, 1);

    // Legs.
    ctx.strokeStyle = PALETTE.farmerOveralls;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-6, -52);
    ctx.lineTo(-6 + stepping, 0);
    ctx.moveTo(8, -52);
    ctx.lineTo(8 - stepping, 0);
    ctx.stroke();
    // Overalls.
    ctx.fillStyle = PALETTE.farmerOveralls;
    roundRect(ctx, -20, -108, 44, 60, 8);
    ctx.fill();
    // Shirt.
    ctx.fillStyle = PALETTE.farmerShirt;
    roundRect(ctx, -24, -140, 52, 40, 10);
    ctx.fill();
    // Arms: one holds the pitchfork, one pumps while running.
    ctx.strokeStyle = PALETTE.farmerShirt;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(20, -132);
    ctx.lineTo(34, -108 + (hunting ? -14 : stepping * 0.5));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-20, -132);
    ctx.lineTo(-32, -104 - stepping * 0.5);
    ctx.stroke();
    // Head.
    ctx.fillStyle = PALETTE.farmerSkin;
    ctx.beginPath();
    ctx.arc(4, -158, 17, 0, Math.PI * 2);
    ctx.fill();
    // Moustache and angry brows.
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(-6, -150, 20, 5);
    ctx.fillRect(-4, -172, 8, 4);
    ctx.fillRect(8, -172, 8, 4);
    // Eyes.
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(0, -162, 2.4, 0, Math.PI * 2);
    ctx.arc(12, -162, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Straw hat.
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.beginPath();
    ctx.ellipse(4, -172, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(4, -174, 15, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#d43d2a';
    ctx.fillRect(-11, -176, 30, 5);
    // Pitchfork.
    ctx.strokeStyle = '#8a8a8a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(34, -190);
    ctx.lineTo(34, -60);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(24, -190);
    ctx.lineTo(24, -172);
    ctx.moveTo(34, -190);
    ctx.lineTo(34, -170);
    ctx.moveTo(44, -190);
    ctx.lineTo(44, -172);
    ctx.stroke();
    ctx.restore();

    // "SPOTTED!" floats above him for a moment when a chase begins.
    if (farmer.state === 'chase' && farmer.stateTime < 1.4) {
      ctx.save();
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#d43d2a';
      ctx.strokeStyle = '#fff6e0';
      ctx.lineWidth = 5;
      const label = 'SPOTTED!';
      ctx.strokeText(label, x, y - 210);
      ctx.fillText(label, x, y - 210);
      ctx.restore();
    }
  }

  drawObstacle(ctx, obstacle, cameraX, time) {
    const x = obstacle.x - cameraX;
    const y = obstacle.y;
    if (x < -220 || x > CANVAS_W + 220) return;
    switch (obstacle.kind) {
      case 'fence': {
        ctx.fillStyle = '#8a5a2b';
        ctx.fillRect(x, y, 8, obstacle.h);
        ctx.fillRect(x + obstacle.w - 8, y, 8, obstacle.h);
        ctx.fillRect(x - 6, y + 10, obstacle.w + 12, 8);
        ctx.fillRect(x - 6, y + 34, obstacle.w + 12, 8);
        break;
      }
      case 'haybale': {
        ctx.fillStyle = '#e8c85a';
        roundRect(ctx, x, y, obstacle.w, obstacle.h, 12);
        ctx.fill();
        ctx.strokeStyle = '#b89a3a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 12);
        ctx.lineTo(x + obstacle.w - 8, y + 12);
        ctx.moveTo(x + 8, y + obstacle.h - 12);
        ctx.lineTo(x + obstacle.w - 8, y + obstacle.h - 12);
        ctx.stroke();
        break;
      }
      case 'puddle': {
        ctx.fillStyle = '#6b4a2f';
        ctx.beginPath();
        ctx.ellipse(x + obstacle.w / 2, GROUND_Y - 4, obstacle.w / 2, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.beginPath();
        ctx.ellipse(x + obstacle.w / 2 - 14, GROUND_Y - 6, 22, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'pumpkin': {
        const spin = obstacle.phase;
        ctx.save();
        ctx.translate(x + obstacle.w / 2, GROUND_Y - obstacle.h / 2);
        ctx.rotate(spin);
        ctx.fillStyle = '#e8823a';
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c65d21';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#5d8438';
        ctx.fillRect(-3, -30, 6, 10);
        ctx.restore();
        break;
      }
      case 'knife': {
        // A thrown carving knife, spinning as it flies at head height.
        ctx.save();
        ctx.translate(x + obstacle.w / 2, GROUND_Y - 62);
        ctx.rotate(obstacle.phase);
        ctx.fillStyle = '#d8d8d8';
        ctx.beginPath();
        ctx.moveTo(-26, -6);
        ctx.lineTo(10, -6);
        ctx.lineTo(26, 0);
        ctx.lineTo(10, 6);
        ctx.lineTo(-26, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#4a2c14';
        ctx.fillRect(-34, -6, 10, 12);
        ctx.restore();
        break;
      }
      case 'oven': {
        // A big farmhouse oven; its door glows when it blasts hot air.
        ctx.fillStyle = '#3a3a3a';
        roundRect(ctx, x, y, obstacle.w, obstacle.h, 10);
        ctx.fill();
        ctx.fillStyle = '#222';
        ctx.fillRect(x + 14, y + 14, obstacle.w - 28, 52);
        ctx.fillStyle = obstacle.blasting ? '#ff9a2a' : '#5a2c14';
        ctx.fillRect(x + 20, y + 20, obstacle.w - 40, 40);
        if (obstacle.blasting) {
          const flicker = 0.6 + Math.sin(time * 30) * 0.4;
          ctx.fillStyle = `rgba(255, 154, 42, ${flicker})`;
          ctx.beginPath();
          ctx.moveTo(x - 10, y + 30);
          ctx.lineTo(x - 62, y + 10);
          ctx.lineTo(x - 62, y + 90);
          ctx.lineTo(x - 10, y + 70);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffdf6b';
          ctx.font = 'bold 18px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('HOT!', x - 36, y + 56);
        }
        ctx.fillStyle = '#888';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(x + 34 + i * 40, y + 88, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      default:
        break;
    }
  }

  drawCorn(ctx, item, cameraX, time) {
    const x = item.x - cameraX;
    if (x < -40 || x > CANVAS_W + 40) return;
    const bob = Math.sin(time * 3 + item.x * 0.05) * 4;
    const y = item.y + bob;
    if (item.golden) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(time * 2) * 0.3);
      ctx.fillStyle = PALETTE.featherGold;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b89a3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, -18);
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.fillStyle = PALETTE.corn;
    ctx.beginPath();
    ctx.ellipse(x, y, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a800';
    ctx.beginPath();
    ctx.ellipse(x, y, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.corn;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.beginPath();
        ctx.arc(x - 4 + c * 8, y - 8 + r * 8, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // The forest gate: the finish line of the whole escape.
  drawGate(ctx, cameraX, distance) {
    const gateX = 1800 * 10 - cameraX; // escape distance in px
    if (gateX < -300 || gateX > CANVAS_W + 300) return;
    ctx.fillStyle = '#5d8438';
    ctx.fillRect(gateX - 14, GROUND_Y - 260, 28, 260);
    ctx.fillRect(gateX + 186, GROUND_Y - 260, 28, 260);
    ctx.fillStyle = '#6e4520';
    ctx.fillRect(gateX - 20, GROUND_Y - 268, 240, 26);
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('FREEDOM', gateX + 100, GROUND_Y - 276);
    ctx.fillStyle = '#7fae4c';
    ctx.beginPath();
    ctx.arc(gateX + 100, GROUND_Y - 320, 60, 0, Math.PI * 2);
    ctx.fill();
  }

  drawParticles(ctx, cameraX) {
    for (const p of this.particles) {
      const x = p.x - cameraX;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      if (p.kind === 'feather') {
        ctx.beginPath();
        ctx.ellipse(x, p.y, p.size, p.size * 0.5, p.life * 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7);
      }
    }
    ctx.globalAlpha = 1;
  }

  // A red vignette that grows as the farmer closes in.
  drawDangerVignette(ctx, closeness) {
    if (closeness <= 0) return;
    const grad = ctx.createRadialGradient(
      CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.35,
      CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.85,
    );
    grad.addColorStop(0, 'rgba(212, 61, 42, 0)');
    grad.addColorStop(1, `rgba(212, 61, 42, ${0.45 * closeness})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  clear() {
    this.ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  }
}
