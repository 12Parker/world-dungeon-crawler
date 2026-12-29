/**
 * GamepadController — HTML5 Gamepad API polling for couch / Steam Deck play.
 *
 * Left Stick / D-Pad: Move Carl
 * A (0): Barefoot Stomp    | X (2): Gauntlet Jab   | B (1): Donut Missiles
 * Y (3): Stasis Capture    | LB/LT (4/6): Tactical Reflex (hold)
 * RB (5): Throw Stasis     | RT (7): Light Dynamite
 * Select (8): Bag & Skills | Start (9): Safe Room (when inside)
 */
export interface GamepadActions {
  onMove: (mx: number, my: number) => void;
  onPunch: () => void;
  onStomp: () => void;
  onMissiles: () => void;
  onStasisCapture: () => void;
  onThrowStasis: () => void;
  onLightBomb: () => void;
  onReflexChange: (active: boolean) => void;
  onToggleBag: () => void;
  onToggleSafeRoom: () => void;
  onAssist: () => void;
}

export class GamepadController {
  private prevButtons = new Set<number>();
  private reflexHeld = false;
  public connectedName: string | null = null;

  public poll(actions: GamepadActions): boolean {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return false;
    const pads = navigator.getGamepads();
    const pad = pads.find((p) => p && p.connected);
    if (!pad) {
      this.connectedName = null;
      return false;
    }
    this.connectedName = pad.id;

    const dead = 0.22;
    let mx = Math.abs(pad.axes[0] ?? 0) > dead ? pad.axes[0] : 0;
    let my = Math.abs(pad.axes[1] ?? 0) > dead ? pad.axes[1] : 0;
    if (pad.buttons[14]?.pressed) mx = -1;
    if (pad.buttons[15]?.pressed) mx = 1;
    if (pad.buttons[12]?.pressed) my = -1;
    if (pad.buttons[13]?.pressed) my = 1;
    actions.onMove(mx, my);

    const isPressed = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
    const justPressed = (idx: number) => isPressed(idx) && !this.prevButtons.has(idx);

    if (justPressed(0)) actions.onStomp();
    if (justPressed(2)) actions.onPunch();
    if (justPressed(1)) actions.onMissiles();
    if (justPressed(3)) actions.onStasisCapture();
    if (justPressed(5)) actions.onThrowStasis();
    if (justPressed(7)) actions.onLightBomb();
    if (justPressed(8)) actions.onToggleBag();
    if (justPressed(9)) actions.onToggleSafeRoom();
    if (justPressed(11)) actions.onAssist();

    const wantReflex = isPressed(4) || isPressed(6);
    if (wantReflex !== this.reflexHeld) {
      this.reflexHeld = wantReflex;
      actions.onReflexChange(wantReflex);
    }

    this.prevButtons.clear();
    pad.buttons.forEach((b, i) => {
      if (b.pressed) this.prevButtons.add(i);
    });
    return true;
  }
}
