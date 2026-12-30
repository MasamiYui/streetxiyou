export interface InputFrame {
  moveX: number;
  moveY: number;
  sprinting: boolean;
  attackPressed: boolean;
  jumpPressed: boolean;
  dodgePressed: boolean;
  chargeHeld: boolean;
  specialPressed: boolean;
  tenHitPressed: boolean;
  unitePressed: boolean;
  itemPressed: boolean;
  cyclePrevPressed: boolean;
  cycleNextPressed: boolean;
  pausePressed: boolean;
  confirmPressed: boolean;
}

export class InputManager {
  private held = new Set<string>();
  private pressed = new Set<string>();
  private lastTapDir: { dir: -1 | 1; time: number } | null = null;
  private sprintDir: -1 | 0 | 1 = 0;
  private prevGamepadButtons: boolean[] = [];

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    const gameCodes = [
      'KeyW', 'KeyA', 'KeyS', 'KeyD',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'KeyJ', 'KeyK', 'KeyL', 'KeyU', 'KeyI', 'KeyO', 'KeyH',
      'KeyQ', 'KeyE', 'Space', 'Enter', 'Escape', 'KeyP',
    ];
    if (gameCodes.includes(code)) {
      e.preventDefault();
    }
    if (!this.held.has(code)) {
      this.pressed.add(code);
      const now = performance.now();
      if (code === 'KeyD' || code === 'ArrowRight') {
        if (this.lastTapDir && this.lastTapDir.dir === 1 && now - this.lastTapDir.time < 260) {
          this.sprintDir = 1;
        }
        this.lastTapDir = { dir: 1, time: now };
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        if (this.lastTapDir && this.lastTapDir.dir === -1 && now - this.lastTapDir.time < 260) {
          this.sprintDir = -1;
        }
        this.lastTapDir = { dir: -1, time: now };
      }
    }
    this.held.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.held.delete(e.code);
    if (
      (e.code === 'KeyD' || e.code === 'ArrowRight') &&
      !this.held.has('KeyD') &&
      !this.held.has('ArrowRight') &&
      this.sprintDir === 1
    ) {
      this.sprintDir = 0;
    }
    if (
      (e.code === 'KeyA' || e.code === 'ArrowLeft') &&
      !this.held.has('KeyA') &&
      !this.held.has('ArrowLeft') &&
      this.sprintDir === -1
    ) {
      this.sprintDir = 0;
    }
  };

  private onBlur = () => {
    this.held.clear();
    this.pressed.clear();
    this.sprintDir = 0;
  };

  public attach(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  public poll(facing: 1 | -1): InputFrame {
    let moveX = 0;
    let moveY = 0;
    if (this.held.has('KeyA') || this.held.has('ArrowLeft')) moveX -= 1;
    if (this.held.has('KeyD') || this.held.has('ArrowRight')) moveX += 1;
    if (this.held.has('KeyW') || this.held.has('ArrowUp')) moveY -= 1;
    if (this.held.has('KeyS') || this.held.has('ArrowDown')) moveY += 1;

    let gpAttack = false;
    let gpJump = false;
    let gpDodge = false;
    let gpCharge = false;
    let gpSpecial = false;
    let gpUnite = false;
    let gpItem = false;
    let gpPause = false;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads?.[0];
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (Math.abs(ax) > 0.25) moveX = ax;
      if (Math.abs(ay) > 0.25) moveY = ay;
      const btns = pad.buttons.map((b) => b.pressed);
      const justPressed = (idx: number) => Boolean(btns[idx] && !this.prevGamepadButtons[idx]);
      gpAttack = justPressed(2) || justPressed(0);
      gpJump = justPressed(1);
      gpDodge = justPressed(5);
      gpCharge = Boolean(btns[4]);
      gpSpecial = justPressed(3);
      gpUnite = justPressed(7);
      gpItem = justPressed(6);
      gpPause = justPressed(9);
      this.prevGamepadButtons = btns;
    }

    const specialRaw = this.pressed.has('KeyI') || gpSpecial;
    const holdingForward = (facing === 1 && moveX > 0.3) || (facing === -1 && moveX < -0.3);

    const frame: InputFrame = {
      moveX,
      moveY,
      sprinting: this.sprintDir !== 0 && Math.sign(moveX) === this.sprintDir,
      attackPressed: this.pressed.has('KeyJ') || gpAttack,
      jumpPressed: this.pressed.has('KeyK') || gpJump,
      dodgePressed: this.pressed.has('KeyL') || gpDodge,
      chargeHeld: this.held.has('KeyU') || gpCharge,
      specialPressed: specialRaw && !holdingForward,
      tenHitPressed: specialRaw && holdingForward,
      unitePressed: this.pressed.has('KeyO') || gpUnite,
      itemPressed: this.pressed.has('KeyH') || gpItem,
      cyclePrevPressed: this.pressed.has('KeyQ'),
      cycleNextPressed: this.pressed.has('KeyE'),
      pausePressed: this.pressed.has('Escape') || this.pressed.has('KeyP') || gpPause,
      confirmPressed:
        this.pressed.has('Space') ||
        this.pressed.has('Enter') ||
        this.pressed.has('KeyJ') ||
        gpAttack,
    };

    this.pressed.clear();
    return frame;
  }
}
