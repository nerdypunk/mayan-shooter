// Keyboard and mouse. Systems read `input`; presses stay set until a step consumes them.
import { emit } from "../core/events";
import { getPhase, setPhase, useSession } from "../core/session";
import { useSettings } from "../core/settings";

declare module "../core/events" {
  interface GameEvents {
    /** The browser refused to capture the mouse (true), or gave it after all (false). */
    "mouse:refused": { refused: boolean };
  }
}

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

const WHEEL_NOTCH = 100;
let wheelAt = 0;
let wheelTravel = 0;

let canvas: HTMLCanvasElement | null = null;
const locked = () => !!canvas && document.pointerLockElement === canvas;

/**
 * Start or resume. The browser can refuse to capture the mouse (an embedded page, or a click
 * right after Esc): the game still runs, looking around with the free cursor, and the next
 * click on the game asks again.
 */
export function play() {
  clearInput();
  freeY = null;
  setPhase("playing");
  grabMouse();
}

let retry = 0;
let everLocked = false;
/**
 * Raw movement first: it skips the system's mouse acceleration and the false jumps some systems
 * report. Browsers also refuse for about a second after Esc, so try again a few times. A page that
 * embeds the game can refuse for good: the interface hears about it and says so.
 */
async function grabMouse(tries = 4) {
  clearTimeout(retry);
  const el = canvas;
  const wanted = () => !locked() && getPhase() === "playing";
  if (!el || !wanted()) return;
  try {
    await el.requestPointerLock({ unadjustedMovement: true });
  } catch {
    try {
      await el.requestPointerLock();
    } catch {
      /* checked below */
    }
  }
  // Older browsers return no promise, so look at the result instead.
  retry = window.setTimeout(() => {
    if (!wanted()) return;
    if (!everLocked || tries <= 1) emit("mouse:refused", { refused: true });
    if (tries > 1) grabMouse(tries - 1);
  }, 400);
}

/** Radians per pixel at sensitivity 1: a full turn is about 14 cm of an 800 dpi mouse. */
const LOOK = 0.0014;
/** Movement this soon after the mouse is captured or comes back into the window isn't the player's (ms). */
const SETTLE = 80;
/** One event this big (px) right after small ones is a glitch: a real flick speeds up over several. */
const SPIKE = 250;
/**
 * Without capture the cursor can leave the window, so moving it can't be the whole control:
 * its height in the window is the camera's height (this many radians from top to bottom), and
 * resting it near the left or right edge keeps turning (radians/s).
 */
const FREE_TILT = 2.2;
const EDGE = 0.16;
const EDGE_TURN = 2.6;
let edgeTurn = 0;
/** Last cursor height, or null to start from wherever it is. */
let freeY: number | null = null;

/** Called once per frame, before the look is read. */
export function updateLook(dt: number) {
  if (edgeTurn && !locked() && getPhase() === "playing") input.lookX += edgeTurn * dt;
}

export function installInput(el: HTMLCanvasElement) {
  canvas = el;
  let wasLocked = false;
  let settleUntil = 0;
  let lastSize = 0;
  let lastMove = 0;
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
  const freeLook = (e: MouseEvent) => {
    const side = e.clientX / innerWidth;
    edgeTurn = EDGE_TURN * (side < EDGE ? side / EDGE - 1 : side > 1 - EDGE ? 1 - (1 - side) / EDGE : 0);
    const { sensitivity, invertY } = useSettings.getState();
    if (e.timeStamp > settleUntil) input.lookX += e.movementX * LOOK * 1.5 * sensitivity;
    // From position to position, also across a trip outside, so height and tilt never drift apart.
    input.lookY += ((e.clientY - (freeY ?? e.clientY)) / innerHeight) * FREE_TILT * (invertY ? -1 : 1);
    freeY = e.clientY;
  };
  const mousemove = (e: MouseEvent) => {
    if (!playing()) return;
    if (!locked()) return freeLook(e);
    const size = Math.hypot(e.movementX, e.movementY);
    const before = e.timeStamp - lastMove < 100 ? lastSize : 0;
    lastSize = size;
    lastMove = e.timeStamp;
    if (e.timeStamp < settleUntil || (size > SPIKE && size > before * 8)) return;
    const { sensitivity, invertY } = useSettings.getState();
    input.lookX += e.movementX * LOOK * sensitivity;
    input.lookY += e.movementY * LOOK * sensitivity * (invertY ? -1 : 1);
  };
  const wheel = (e: WheelEvent) => {
    if (!playing() || !e.deltaY) return;
    // One notch, one weapon. Trackpads and free-spinning wheels send a stream of small events:
    // the first counts at once, the rest only for every full notch of travel.
    const travel = e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : e.deltaY * 100;
    if (e.timeStamp - wheelAt > 200 || travel * wheelTravel < 0) wheelTravel = Math.sign(travel) * WHEEL_NOTCH;
    else wheelTravel += travel;
    wheelAt = e.timeStamp;
    if (Math.abs(wheelTravel) < WHEEL_NOTCH) return;
    wheelTravel = 0;
    input.cycle = Math.sign(travel);
  };
  const lockchange = () => {
    // The browser eats the Esc that releases the mouse, so the release itself is the pause.
    if (wasLocked && !locked() && playing()) setPhase("paused");
    wasLocked = locked();
    if (wasLocked) {
      everLocked = true;
      emit("mouse:refused", { refused: false });
      // It can arrive after the game has already been paused.
      if (!playing()) document.exitPointerLock();
    }
    edgeTurn = 0;
    settleUntil = performance.now() + SETTLE;
  };
  const enter = () => void (settleUntil = performance.now() + SETTLE);
  const leave = () => void (edgeTurn = 0);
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
  document.documentElement.addEventListener("mouseenter", enter);
  document.documentElement.addEventListener("mouseleave", leave);
  el.addEventListener("contextmenu", menu);
  document.addEventListener("pointerlockchange", lockchange);
  const unsub = useSession.subscribe((s) => {
    if (s.phase === "playing") return;
    clearTimeout(retry);
    edgeTurn = 0;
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
    document.documentElement.removeEventListener("mouseenter", enter);
    document.documentElement.removeEventListener("mouseleave", leave);
    el.removeEventListener("contextmenu", menu);
    document.removeEventListener("pointerlockchange", lockchange);
    unsub();
  };
}
