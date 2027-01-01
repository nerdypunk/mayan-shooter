// Keyboard and mouse. Systems read `input`; presses stay set until a step consumes them.
import { getPhase, setPhase, useSession } from "../core/session";
import { useSettings } from "../core/settings";

const KEYS = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  sprint: ["ShiftLeft", "ShiftRight"],
};
const PRESSES: Record<string, "jump" | "melee" | "tool"> = { Space: "jump", KeyF: "melee", KeyG: "tool" };

const held = new Set<string>();
const any = (codes: string[]) => codes.some((c) => held.has(c));

export const input = {
  /** -1..1, x = right, z = back. */
  get moveX() {
    return +any(KEYS.right) - +any(KEYS.left);
  },
  get moveZ() {
    return +any(KEYS.back) - +any(KEYS.forward);
  },
  get sprint() {
    return any(KEYS.sprint);
  },
  /** Held down. */
  fire: false,
  altFire: false,
  /** One-shot presses. Read with `consume`. */
  pressed: { jump: false, melee: false, tool: false, fire: false },
  /** Weapon slot asked for (1..9), 0 = none. */
  slot: 0,
  /** Mouse wheel: +1 next weapon, -1 previous. */
  cycle: 0,
  /** Radians of mouse movement since the last frame. */
  lookX: 0,
  lookY: 0,
};

export function consume(name: keyof typeof input.pressed) {
  const was = input.pressed[name];
  input.pressed[name] = false;
  return was;
}

export function clearInput() {
  held.clear();
  input.fire = input.altFire = false;
  input.pressed = { jump: false, melee: false, tool: false, fire: false };
  input.slot = input.cycle = input.lookX = input.lookY = 0;
}

let canvas: HTMLCanvasElement | null = null;
const locked = () => !!canvas && document.pointerLockElement === canvas;

/**
 * Start or resume. The browser can refuse to capture the mouse (an embedded page, or a click
 * right after Esc): the game still runs, looking around with the free cursor, and the next
 * click on the game asks again.
 */
export function play() {
  clearInput();
  setPhase("playing");
  grabMouse();
}
function grabMouse() {
  try {
    const p = canvas?.requestPointerLock() as Promise<void> | undefined;
    p?.catch?.(() => {});
  } catch {
    /* no pointer lock here */
  }
}

export function installInput(el: HTMLCanvasElement) {
  canvas = el;
  let wasLocked = false;
  const playing = () => getPhase() === "playing";

  const keydown = (e: KeyboardEvent) => {
    if (!playing()) return;
    if (e.code === "Escape" && !locked()) return setPhase("paused");
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    held.add(e.code);
    if (e.repeat) return;
    const press = PRESSES[e.code];
    if (press) input.pressed[press] = true;
    if (/^Digit[1-9]$/.test(e.code)) input.slot = Number(e.code.slice(5));
  };
  const keyup = (e: KeyboardEvent) => void held.delete(e.code);
  const mousedown = (e: MouseEvent) => {
    if (!playing() || e.target !== el) return;
    if (!locked()) grabMouse();
    if (e.button === 0) input.fire = input.pressed.fire = true;
    if (e.button === 2) input.altFire = true;
  };
  const mouseup = (e: MouseEvent) => {
    if (e.button === 0) input.fire = false;
    if (e.button === 2) input.altFire = false;
  };
  const mousemove = (e: MouseEvent) => {
    if (!playing()) return;
    const { sensitivity, invertY } = useSettings.getState();
    input.lookX += e.movementX * 0.0022 * sensitivity;
    input.lookY += e.movementY * 0.0022 * sensitivity * (invertY ? -1 : 1);
  };
  const wheel = (e: WheelEvent) => {
    if (playing()) input.cycle = Math.sign(e.deltaY);
  };
  const lockchange = () => {
    // The browser eats the Esc that releases the mouse, so the release itself is the pause.
    if (wasLocked && !locked() && playing()) setPhase("paused");
    wasLocked = locked();
  };
  const blur = () => {
    clearInput();
    if (playing()) setPhase("paused");
  };
  const menu = (e: MouseEvent) => e.preventDefault();

  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("mousedown", mousedown);
  window.addEventListener("mouseup", mouseup);
  window.addEventListener("mousemove", mousemove);
  window.addEventListener("wheel", wheel, { passive: true });
  window.addEventListener("blur", blur);
  el.addEventListener("contextmenu", menu);
  document.addEventListener("pointerlockchange", lockchange);
  const unsub = useSession.subscribe((s) => {
    if (s.phase === "playing") return;
    clearInput();
    if (locked()) document.exitPointerLock();
  });
  return () => {
    window.removeEventListener("keydown", keydown);
    window.removeEventListener("keyup", keyup);
    window.removeEventListener("mousedown", mousedown);
    window.removeEventListener("mouseup", mouseup);
    window.removeEventListener("mousemove", mousemove);
    window.removeEventListener("wheel", wheel);
    window.removeEventListener("blur", blur);
    el.removeEventListener("contextmenu", menu);
    document.removeEventListener("pointerlockchange", lockchange);
    unsub();
  };
}
