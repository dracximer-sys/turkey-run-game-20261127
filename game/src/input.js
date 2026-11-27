// input.js — keyboard and mouse, kept in one place so the game loop only
// ever asks "what is the player doing right now?" Keys are tracked as a
// set of currently-held actions; mouse clicks are delivered as named
// button presses the menus can read.
//
// Controls:
//   ArrowLeft / A — run left        ArrowRight / D — run right
//   Space / ArrowUp / W — jump     ArrowDown / S — hide (near hay)
//   Shift — dash                   P — pause    M — mute
//   Enter — start / restart        Click — menu buttons

const KEY_ACTIONS = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
  ArrowDown: 'hide',
  KeyS: 'hide',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  Enter: 'confirm',
  KeyP: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
};

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set(); // actions pressed since the last consume
    this.mouse = { x: 0, y: 0, clicked: false };
    this.canvas = canvas;
    this.onFirstGesture = null; // set by main.js to unlock audio

    window.addEventListener('keydown', (event) => {
      const action = KEY_ACTIONS[event.code];
      if (!action) return;
      if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'ArrowDown') {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(action);
      this.held.add(action);
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('keyup', (event) => {
      const action = KEY_ACTIONS[event.code];
      if (action) this.held.delete(action);
    });
    window.addEventListener('blur', () => this.held.clear());

    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.mouse.x = (event.clientX - rect.left) * scaleX;
      this.mouse.y = (event.clientY - rect.top) * scaleY;
      this.mouse.clicked = true;
      if (this.onFirstGesture) this.onFirstGesture();
    });
  }

  isHeld(action) {
    return this.held.has(action);
  }

  // True once per physical press, then consumed.
  wasPressed(action) {
    if (!this.pressed.has(action)) return false;
    this.pressed.delete(action);
    return true;
  }

  // True once per click, then consumed.
  wasClicked() {
    if (!this.mouse.clicked) return false;
    this.mouse.clicked = false;
    return true;
  }

  // Call at the end of each frame so stale presses do not leak into the
  // next frame (a press still held is read through isHeld instead).
  endFrame() {
    this.pressed.clear();
  }

  // A point inside a button rectangle, for menu hit-testing.
  clickInside(rect) {
    if (!this.mouse.clicked) return false;
    const inside =
      this.mouse.x >= rect.x &&
      this.mouse.x <= rect.x + rect.w &&
      this.mouse.y >= rect.y &&
      this.mouse.y <= rect.y + rect.h;
    if (inside) this.mouse.clicked = false;
    return inside;
  }
}
