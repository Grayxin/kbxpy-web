/**
 * Keyboard & virtual button input handler with double-tap dash and combo buffer.
 * Classic Dad 'n Me controls:
 *   Arrow Keys : Move (Double-tap Left/Right to Dash)
 *   A or J     : Light Attack (Punch 1)
 *   S or K     : Heavy Attack (Punch 2 / Uppercut / Throw)
 *   D or Space : Grab / Pick up / Throw item
 *   Enter      : Start / Confirm
 *   P / Esc    : Pause
 *   M          : Mute
 */

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.justPressed = new Set();
    this.lastTapTime = { left: 0, right: 0 };
    this.dashDir = 0; // -1 or 1 when double-tap triggers
    this.attackBuffer = null; // { type: 'light'|'heavy'|'grab', time: ms }
    this.onActionCallback = null;

    this._onKeyDown = (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (this.onActionCallback) this.onActionCallback(code);

      if (!this.keys.has(code)) {
        this.keys.add(code);
        this.justPressed.add(code);

        const now = performance.now();
        if (code === 'ArrowLeft') {
          if (now - this.lastTapTime.left < 260) this.dashDir = -1;
          this.lastTapTime.left = now;
        } else if (code === 'ArrowRight') {
          if (now - this.lastTapTime.right < 260) this.dashDir = 1;
          this.lastTapTime.right = now;
        }

        if (code === 'KeyA' || code === 'KeyJ') {
          this.attackBuffer = { type: 'light', time: now };
        } else if (code === 'KeyS' || code === 'KeyK') {
          this.attackBuffer = { type: 'heavy', time: now };
        } else if (code === 'KeyD' || code === 'Space' || code === 'KeyL') {
          this.attackBuffer = { type: 'grab', time: now };
        }
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
      if (e.code === 'ArrowLeft' && this.dashDir === -1) this.dashDir = 0;
      if (e.code === 'ArrowRight' && this.dashDir === 1) this.dashDir = 0;
    };

    this._onBlur = () => {
      this.keys.clear();
      this.justPressed.clear();
      this.dashDir = 0;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  isDown(action) {
    switch (action) {
      case 'left': return this.keys.has('ArrowLeft');
      case 'right': return this.keys.has('ArrowRight');
      case 'up': return this.keys.has('ArrowUp');
      case 'down': return this.keys.has('ArrowDown');
      case 'light': return this.keys.has('KeyA') || this.keys.has('KeyJ');
      case 'heavy': return this.keys.has('KeyS') || this.keys.has('KeyK');
      case 'grab': return this.keys.has('KeyD') || this.keys.has('Space') || this.keys.has('KeyL');
      case 'dash': return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      default: return this.keys.has(action);
    }
  }

  wasPressed(action) {
    switch (action) {
      case 'light': return this.justPressed.has('KeyA') || this.justPressed.has('KeyJ');
      case 'heavy': return this.justPressed.has('KeyS') || this.justPressed.has('KeyK');
      case 'grab': return this.justPressed.has('KeyD') || this.justPressed.has('Space') || this.justPressed.has('KeyL');
      case 'start': return this.justPressed.has('Enter') || this.justPressed.has('Space');
      case 'pause': return this.justPressed.has('KeyP') || this.justPressed.has('Escape');
      case 'mute': return this.justPressed.has('KeyM');
      default: return this.justPressed.has(action);
    }
  }

  consumeBuffer(maxAgeMs = 240) {
    if (!this.attackBuffer) return null;
    if (performance.now() - this.attackBuffer.time <= maxAgeMs) {
      const b = this.attackBuffer.type;
      this.attackBuffer = null;
      return b;
    }
    this.attackBuffer = null;
    return null;
  }

  endFrame() {
    this.justPressed.clear();
  }
}
