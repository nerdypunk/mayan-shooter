// Title, pause, death and victory screens, with settings, controls and the mouse notice.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useL10n } from "../../i18n";
import type { L10n, Lang } from "../../i18n";
import { IS_TOUCH } from "../../config";
import { useGame, type Quality } from "../../state/useGame";
import { ARENAS } from "../arenas/data";
import { useSurvival } from "../encounters/survival";
import { useView } from "../core/session";
import { setSettings, useSettings } from "../core/settings";
import { restart } from "../core/systems";
import { play } from "../player/input";
import { GAME_TITLE } from "./brand";
import { Fret, Icon, Numeral, Struck, Wheel } from "./glyphs";
import { framed } from "./mouse";
import { runTime, survived, timeParts, useHud, useTick, type Screen } from "./state";
import { CONTROLS, TEXT } from "./text";
import { xp, xpText } from "./xp";

type Page = "main" | "settings" | "controls";
type MenuScreen = Exclude<Screen, "playing" | "hud">;

const again = () => {
  restart();
  play();
};
const ownTab = () => location.href.replace(/([?&])hud(=[^&]*)?&?/, "$1").replace(/[?&]$/, "");

/** The name as a struck piece of hot metal: first word large with a blade cut through it, the rest on the bar below. */
function Logo() {
  const [head, ...rest] = GAME_TITLE.split(" ");
  const tail = rest.join(" ");
  const letters = (word: string) => [...word].map((c, i) => <span key={i} style={{ "--i": i } as CSSProperties}>{c === " " ? "\u00a0" : c}</span>);
  return (
    <h1 className="fps-logo" aria-label={GAME_TITLE} style={{ "--n": Math.max(4, head.length) } as CSSProperties}>
      <span className="word" aria-hidden>
        <span className="cut"><b>{letters(head)}</b></span>
        <i className="glint" />
      </span>
      {tail && <em aria-hidden><Fret />{tail}</em>}
    </h1>
  );
}

const TONES = { ember: ["255,122,31", "255,196,107"], ash: ["215,20,42", "120,100,100"], jade: ["47,224,168", "255,196,107"] };
interface Spark { x: number; y: number; z: number; p: number; c: number }
/** Sparks off the braziers: small squares, like everything else in this world. Ash falls; the rest rises. */
function Embers({ tone }: { tone: keyof typeof TONES }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sparks = useRef<Spark[]>([]);
  const time = useRef(0);
  const drawn = useRef(false);
  useTick((dt) => {
    const el = ref.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const still = useSettings.getState().reducedMotion;
    if (still && drawn.current) return;
    const w = Math.round(el.clientWidth / 2);
    const h = Math.round(el.clientHeight / 2);
    if (el.width !== w || el.height !== h) {
      el.width = w;
      el.height = h;
    }
    const list = sparks.current;
    if (!list.length) for (let i = 0; i < 80; i++) list.push({ x: Math.random(), y: Math.random(), z: 0.25 + Math.random() ** 2 * 0.75, p: Math.random() * 6.3, c: +(Math.random() < 0.3) });
    time.current += dt;
    const t = time.current;
    const dir = tone === "ash" ? 1 : -1;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (const s of list) {
      s.y += dir * dt * (0.025 + s.z * 0.075);
      s.x += dt * (Math.sin(t * 0.7 + s.p) * 0.02 + 0.006) * s.z;
      if (s.y < -0.05 || s.y > 1.05) {
        s.y = dir < 0 ? 1.05 : -0.05;
        s.x = Math.random();
      }
      const fade = dir < 0 ? Math.min(1, s.y * 1.6) : Math.min(1, (1 - s.y) * 1.6);
      const a = fade * (0.55 + 0.45 * Math.sin(t * 5 * s.z + s.p * 3)) * (0.35 + s.z * 0.65);
      const size = Math.max(1, Math.round(s.z * 2.6 * (w / 640)));
      const x = Math.round(s.x * w);
      const y = Math.round(s.y * h);
      ctx.fillStyle = `rgba(${TONES[tone][s.c]},${(a * 0.1).toFixed(3)})`;
      ctx.fillRect(x - size, y - size, size * 3, size * 3);
      ctx.fillStyle = `rgba(${TONES[tone][s.c]},${a.toFixed(3)})`;
      ctx.fillRect(x, y, size, size);
    }
    drawn.current = true;
  });
  return <canvas ref={ref} className="fps-embers" aria-hidden />;
}

function Slider({ label, value, min, max, step, show, onChange }: { label: string; value: number; min: number; max: number; step: number; show: string; onChange: (v: number) => void }) {
  return (
    <label className="fps-field">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => onChange(+e.target.value)} />
      <output>{show}</output>
    </label>
  );
}

function Choice<T>({ label, hint, value, options, onChange }: { label: string; hint?: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="fps-field" role="group" aria-label={label}>
      <span>{label}{hint && <small>{hint}</small>}</span>
      <div className="fps-choice">
        {options.map(([v, text]) => (
          <button key={text} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend>{title}<Fret /></legend>
      {children}
    </fieldset>
  );
}

function Settings() {
  const l = useL10n();
  const s = useSettings();
  const lang = useGame((g) => g.lang);
  const setLang = useGame((g) => g.setLang);
  const percent = (v: number) => `${Math.round(v * 100)}`;
  const yesNo: [boolean, string][] = [[true, l(TEXT.yes)], [false, l(TEXT.no)]];
  return (
    <div className="fps-settings">
      <Group title={l(TEXT.aim)}>
        <Slider label={l(TEXT.sensitivity)} value={s.sensitivity} min={0.2} max={3} step={0.1} show={s.sensitivity.toFixed(1)} onChange={(sensitivity) => setSettings({ sensitivity })} />
        <Choice label={l(TEXT.invertY)} value={s.invertY} options={yesNo} onChange={(invertY) => setSettings({ invertY })} />
      </Group>
      <Group title={l(TEXT.sound)}>
        <Slider label={l(TEXT.volume)} value={s.volume} min={0} max={1} step={0.05} show={percent(s.volume)} onChange={(volume) => setSettings({ volume })} />
        <Slider label={l(TEXT.music)} value={s.musicVolume} min={0} max={1} step={0.05} show={percent(s.musicVolume)} onChange={(musicVolume) => setSettings({ musicVolume })} />
      </Group>
      <Group title={l(TEXT.picture)}>
        <Slider label={l(TEXT.fov)} value={s.fov} min={60} max={100} step={1} show={`${s.fov}°`} onChange={(fov) => setSettings({ fov })} />
        <Choice<Quality> label={l(TEXT.quality)} value={s.quality} options={[["auto", l(TEXT.auto)], ["high", l(TEXT.high)], ["low", l(TEXT.low)]]} onChange={(quality) => setSettings({ quality })} />
        <Choice label={l(TEXT.showFps)} value={s.showFps} options={yesNo} onChange={(showFps) => setSettings({ showFps })} />
      </Group>
      <Group title={l(TEXT.general)}>
        <Choice label={l(TEXT.reducedMotion)} hint={l(TEXT.reducedMotionHint)} value={s.reducedMotion} options={yesNo} onChange={(reducedMotion) => setSettings({ reducedMotion })} />
        <Choice<Lang> label={l(TEXT.language)} value={lang} options={[["es", "Español"], ["en", "English"]]} onChange={setLang} />
      </Group>
    </div>
  );
}

function Controls() {
  const l = useL10n();
  return (
    <dl className="fps-controls">
      {CONTROLS.map(([key, what]) => (
        <div key={key.en}>
          <dt>{l(key).split(/ (?:o|or) /).map((k, i) => <span key={k}>{i > 0 && <small>/</small>}{k.split(" ").map((c) => <kbd key={c}>{c}</kbd>)}</span>)}</dt>
          <dd>{l(what)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The death screen's one question: how long did you last? */
function Lasted() {
  const l = useL10n();
  const result = useSurvival((s) => s.result);
  const best = useSurvival((s) => s.best?.time ?? 0);
  const record = !!result?.record;
  const [time, tenth] = timeParts(result?.time ?? survived());
  const [bm, bd] = timeParts(best);
  return (
    <div className={`fps-lasted ${record ? "record" : ""}`}>
      <p>{l(TEXT.survived)}</p>
      <b>{time}<small>.{tenth}</small></b>
      {record ? <p className="best"><Fret />{l(TEXT.newBest)}<Fret className="flip" /></p> : best > 0 && <p className="best">{l(TEXT.best)} {bm}.{bd}</p>}
    </div>
  );
}

function Tally({ dead }: { dead: boolean }) {
  const l = useL10n();
  const kills = useView((s) => s.kills);
  const finishers = useHud((s) => s.finishers);
  const cleared = useHud((s) => s.cleared.length);
  const hurt = useHud((s) => s.hurt);
  const result = useSurvival((s) => s.result);
  const wave = useSurvival((s) => s.result?.wave ?? s.wave);
  const shards = useSurvival((s) => s.result?.shards ?? s.shards);
  const rows: [L10n, ReactNode][] = [
    [{ es: "XP", en: "XP" }, xpText((result as { xp?: number } | null)?.xp ?? xp.total)],
    ...(dead ? [[TEXT.wave, wave] as [L10n, ReactNode], [TEXT.shards, shards] as [L10n, ReactNode]] : []),
    [TEXT.kills, kills],
    [TEXT.bestChain, <>×{xp.bestChain}</>],
    [TEXT.finishers, finishers],
    ...(dead ? [] : [[TEXT.arenas, <>{cleared}<small>/{Math.max(ARENAS.length, cleared)}</small></>] as [L10n, ReactNode]]),
    ...(dead ? [] : [[TEXT.damageTaken, Math.round(hurt)] as [L10n, ReactNode], [TEXT.time, runTime()] as [L10n, ReactNode]]),
  ];
  return (
    <div className="fps-tally">
      {!dead && <p><Fret />{l(TEXT.report)}<Fret className="flip" /></p>}
      <dl>
        {rows.map(([label, value], i) => (
          <div key={label.en} className={label.en === "XP" ? "xp" : ""} style={{ "--i": i } as CSSProperties}>
            <dd>{value}</dd>
            <dt>{l(label)}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Shown on the pause screen when the page around the game refuses to hand over the mouse. */
function MouseNotice({ onClose }: { onClose: () => void }) {
  const l = useL10n();
  return (
    <div className="fps-notice" role="alertdialog" aria-label={l(TEXT.mouseTitle)}>
      <div className="sign"><Icon name="mouse" /></div>
      <div>
        <h2>{l(TEXT.mouseTitle)}</h2>
        <p>{l(TEXT.mouseBody)}</p>
        <nav className="fps-plates">
          <a className="go" href={ownTab()} target="_blank" rel="noopener"><span>{l(TEXT.ownTab)}<Icon name="out" /></span></a>
          <button onClick={play}><span>{l(TEXT.mouseRetry)}</span></button>
          <button onClick={onClose}><span>{l(TEXT.back)}</span></button>
        </nav>
      </div>
    </div>
  );
}

const HEADS: Record<MenuScreen, [L10n, L10n | null]> = {
  title: [TEXT.title, TEXT.tagline],
  paused: [TEXT.paused, null],
  dead: [TEXT.dead, TEXT.deadLine],
  won: [TEXT.won, TEXT.wonLine],
};
const ACTIONS: Record<MenuScreen, [L10n, () => void][]> = {
  title: [[TEXT.play, play]],
  paused: [[TEXT.resume, play], [TEXT.restart, again]],
  dead: [[TEXT.retry, again]],
  won: [[TEXT.retry, again], [TEXT.explore, play]],
};
/** You die and win with the fire button down: ignore clicks for a moment. Short after dying, so the next run starts fast. */
const GRACE = { dead: 450, won: 700 };

function Menu({ screen, ready, progress }: { screen: MenuScreen; ready: boolean; progress: number }) {
  const l = useL10n();
  const lang = useGame((g) => g.lang);
  const setLang = useGame((g) => g.setLang);
  const refused = useHud((s) => s.mouseRefused) && screen === "paused";
  const [page, setPage] = useState<Page>("main");
  const [armed, setArmed] = useState(screen === "title" || screen === "paused");
  const body = useRef<HTMLDivElement>(null);
  const loading = screen === "title" && !ready;
  const centred = screen === "dead" || screen === "won";

  useEffect(() => {
    if (armed) return;
    const t = setTimeout(() => setArmed(true), GRACE[screen === "won" ? "won" : "dead"]);
    return () => clearTimeout(t);
  }, [armed, screen]);
  // R starts the next run from the death screen, whatever has the focus.
  useEffect(() => {
    if (screen !== "dead" || !armed) return;
    const key = (e: KeyboardEvent) => e.code === "KeyR" && !e.repeat && again();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [screen, armed]);
  // Enter and the arrows work without touching the mouse: whatever has the focus is the lit one.
  useEffect(() => body.current?.querySelector<HTMLElement>("nav button, nav a")?.focus({ preventScroll: true }), [page, armed, loading, refused]);
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && page !== "main") return setPage("main");
    const range = (e.target as HTMLInputElement).type === "range";
    const across = !range && !!(e.target as Element).closest(".fps-plates, .fps-choice");
    const step = ({ ArrowDown: 1, ArrowUp: -1, ...(across ? { ArrowRight: 1, ArrowLeft: -1 } : {}) } as Record<string, number>)[e.key];
    if (!step) return;
    e.preventDefault();
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button, input, a")];
    all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length]?.focus();
  };
  const lit = (e: React.MouseEvent<HTMLElement>) => e.currentTarget.focus({ preventScroll: true });

  const [head, line] = HEADS[screen];
  const items: [string, string, () => void][] = page !== "main" ? [] : [
    ...(loading ? [] : ACTIONS[screen].map(([text, act]): [string, string, () => void] => [text.en, l(text), act])),
    ["settings", l(TEXT.settings), () => setPage("settings")],
    ["controls", l(TEXT.controls), () => setPage("controls")],
  ];
  return (
    <main className={`fps-menu ${screen} ${centred ? "centred" : ""} page-${page}`} onKeyDown={keys}>
      <div className="fps-grade" />
      {screen === "title" && <Wheel />}
      <Embers tone={screen === "dead" ? "ash" : screen === "won" ? "jade" : "ember"} />
      <div className="fps-lang" role="group" aria-label={l(TEXT.language)}>
        {(["es", "en"] as Lang[]).map((v) => <button key={v} aria-pressed={lang === v} onClick={() => setLang(v)}>{v}</button>)}
      </div>

      {refused && page === "main" ? (
        <div ref={body} className="fps-body full"><MouseNotice onClose={() => useHud.setState({ mouseRefused: false })} /></div>
      ) : (
        <div ref={body} className="fps-body">
          <header>
            {screen === "title" && page === "main" ? (
              <>
                <p className="fps-place"><Fret />{l(TEXT.place)}</p>
                <Logo />
                <p className="fps-line">{l(TEXT.tagline)}</p>
              </>
            ) : (
              <>
                <p className="fps-wordmark"><Fret />{GAME_TITLE}<Fret className="flip" /></p>
                <h1 className="fps-head"><Struck text={l(page === "main" ? head : TEXT[page])} /></h1>
                {page === "main" && line && <p className="fps-line">{l(line)}</p>}
              </>
            )}
          </header>
          {page === "settings" && <Settings />}
          {page === "controls" && <Controls />}
          {page === "main" && screen === "dead" && <Lasted />}
          {page === "main" && centred && <Tally dead={screen === "dead"} />}
          {loading && page === "main" && (
            <div className="fps-load" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
              <p>{l(TEXT.loading)}<b>{Math.round(progress * 100)}</b></p>
              <i style={{ "--v": progress.toFixed(3) } as CSSProperties} />
            </div>
          )}
          <nav className={centred || page !== "main" ? "fps-plates" : "fps-list"} inert={!armed}>
            {page === "main" ? (
              items.map(([key, text, act], i) => (
                <button key={key} className={i === 0 && !loading ? "go" : ""} style={{ "--i": i } as CSSProperties} onClick={act} onMouseEnter={lit}>
                  <i><Numeral n={i + 1} /></i>
                  <span>{text}{screen === "dead" && i === 0 && <kbd>R</kbd>}</span>
                </button>
              ))
            ) : (
              <button className="go" onClick={() => setPage("main")}><span>{l(TEXT.back)}</span></button>
            )}
          </nav>
          {IS_TOUCH && screen === "title" && <p className="fps-line">{l(TEXT.desktop)}</p>}
        </div>
      )}

      <footer>
        {framed && screen === "title" ? <a href={ownTab()} target="_blank" rel="noopener">{l(TEXT.framed)}<Icon name="out" /></a> : <span />}
        <span>{l(TEXT.hint)}</span>
      </footer>
    </main>
  );
}

export function Menus({ screen, ready, progress }: { screen: Screen; ready: boolean; progress: number }) {
  return screen === "playing" || screen === "hud" ? null : <Menu key={screen} screen={screen} ready={ready} progress={progress} />;
}
