// Title, pause, death and victory screens, with settings and controls.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useL10n } from "../../i18n";
import type { L10n, Lang } from "../../i18n";
import { IS_TOUCH } from "../../config";
import { useGame, type Quality } from "../../state/useGame";
import { useSession, useView, type Phase } from "../core/session";
import { setSettings, useSettings } from "../core/settings";
import { restart } from "../core/systems";
import { play } from "../player/input";
import { Carved, Icon, Num, sceneImage } from "./art";
import { runTime, useHud } from "./state";
import { CONTROLS, TEXT } from "./text";

type Page = "main" | "settings" | "controls";

const again = () => {
  restart();
  play();
};

function Slider({ label, value, min, max, step, show, onChange }: { label: string; value: number; min: number; max: number; step: number; show: string; onChange: (v: number) => void }) {
  return (
    <label className="fps-field">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => onChange(+e.target.value)} />
      <output>{show}</output>
    </label>
  );
}

function Choice<T>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="fps-field" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="fps-choice">
        {options.map(([v, text]) => (
          <button key={text} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

function Settings() {
  const l = useL10n();
  const s = useSettings();
  const lang = useGame((g) => g.lang);
  const setLang = useGame((g) => g.setLang);
  const percent = (v: number) => `${Math.round(v * 100)}%`;
  const yesNo: [boolean, string][] = [[true, l(TEXT.yes)], [false, l(TEXT.no)]];
  return (
    <div className="fps-settings">
      <Slider label={l(TEXT.sensitivity)} value={s.sensitivity} min={0.2} max={3} step={0.1} show={s.sensitivity.toFixed(1)} onChange={(sensitivity) => setSettings({ sensitivity })} />
      <Slider label={l(TEXT.fov)} value={s.fov} min={60} max={100} step={1} show={`${s.fov}°`} onChange={(fov) => setSettings({ fov })} />
      <Slider label={l(TEXT.volume)} value={s.volume} min={0} max={1} step={0.05} show={percent(s.volume)} onChange={(volume) => setSettings({ volume })} />
      <Slider label={l(TEXT.music)} value={s.musicVolume} min={0} max={1} step={0.05} show={percent(s.musicVolume)} onChange={(musicVolume) => setSettings({ musicVolume })} />
      <Choice<Quality> label={l(TEXT.quality)} value={s.quality} options={[["auto", l(TEXT.auto)], ["high", l(TEXT.high)], ["low", l(TEXT.low)]]} onChange={(quality) => setSettings({ quality })} />
      <Choice label={l(TEXT.invertY)} value={s.invertY} options={yesNo} onChange={(invertY) => setSettings({ invertY })} />
      <Choice label={l(TEXT.showFps)} value={s.showFps} options={yesNo} onChange={(showFps) => setSettings({ showFps })} />
      <Choice<Lang> label={l(TEXT.language)} value={lang} options={[["es", "Español"], ["en", "English"]]} onChange={setLang} />
    </div>
  );
}

function Controls() {
  const l = useL10n();
  return (
    <dl className="fps-controls">
      {CONTROLS.map(([key, what]) => (
        <div key={key.en}>
          <dt><kbd>{l(key)}</kbd></dt>
          <dd>{l(what)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Tally() {
  const l = useL10n();
  const kills = useView((s) => s.kills);
  const finishers = useHud((s) => s.finishers);
  const rows: [L10n, string | number][] = [[TEXT.kills, kills], [TEXT.finishers, finishers], [TEXT.time, runTime()]];
  return (
    <dl className="fps-tally">
      {rows.map(([label, value]) => (
        <div key={label.en}>
          <dt>{l(label)}</dt>
          <dd><Num value={value} px={5} /></dd>
        </div>
      ))}
    </dl>
  );
}

const HEADS: Record<Exclude<Phase, "playing">, [L10n, L10n | null]> = {
  title: [TEXT.title, TEXT.tagline],
  paused: [TEXT.paused, null],
  dead: [TEXT.dead, TEXT.deadLine],
  won: [TEXT.won, TEXT.wonLine],
};
const ACTIONS: Record<Exclude<Phase, "playing">, [L10n, () => void][]> = {
  title: [[TEXT.play, play]],
  paused: [[TEXT.resume, play], [TEXT.restart, again]],
  dead: [[TEXT.retry, again]],
  won: [[TEXT.retry, again], [TEXT.explore, play]],
};
/** You die and win with the fire button down: ignore clicks for a moment. */
const GRACE = 700;

function Menu({ phase, ready, progress }: { phase: Exclude<Phase, "playing">; ready: boolean; progress: number }) {
  const l = useL10n();
  const [page, setPage] = useState<Page>("main");
  const [armed, setArmed] = useState(phase === "title" || phase === "paused");
  const nav = useRef<HTMLElement>(null);
  const loading = phase === "title" && !ready;
  const scene = useMemo(() => (phase === "title" ? sceneImage() : undefined), [phase]);

  useEffect(() => {
    if (armed) return;
    const t = setTimeout(() => setArmed(true), GRACE);
    return () => clearTimeout(t);
  }, [armed]);
  // Enter and the arrows work without touching the mouse.
  useEffect(() => nav.current?.querySelector("button")?.focus({ preventScroll: true }), [page, armed, loading]);
  const arrows = (e: React.KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key === "Escape" && page !== "main") setPage("main");
    if (!step || (e.target as Element).tagName === "INPUT") return;
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button, input")];
    all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length]?.focus();
  };

  const [head, line] = HEADS[phase];
  return (
    <main className={`fps-menu ${phase}`} onKeyDown={arrows}>
      {scene && <div className={`fps-scene ${loading ? "" : "gone"}`} style={{ backgroundImage: scene }} />}
      <section>
        <header>
          {phase !== "title" && <p className="fps-brand"><Icon name="mark" px={2} /> {l(TEXT.title)}</p>}
          <h1><Carved text={l(page === "main" ? head : TEXT[page])} px={page === "main" && phase === "title" ? 9.5 : 7} deep /></h1>
          {page === "main" && line && <p className="fps-line">{l(line)}</p>}
        </header>
        {page === "settings" && <Settings />}
        {page === "controls" && <Controls />}
        {page === "main" && (phase === "dead" || phase === "won") && <Tally />}
        {loading && page === "main" && (
          <div className="fps-load" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
            <p>{l(TEXT.loading)}</p>
            <div className="fps-bar" style={{ "--fill": `${Math.round(progress * 100)}%` } as CSSProperties} />
          </div>
        )}
        <nav ref={nav} inert={!armed}>
          {page === "main" ? (
            <>
              {!loading && ACTIONS[phase].map(([text, act]) => <button key={text.en} onClick={act}><Carved text={l(text)} px={2.5} /></button>)}
              <button onClick={() => setPage("settings")}><Carved text={l(TEXT.settings)} px={2.5} /></button>
              <button onClick={() => setPage("controls")}><Carved text={l(TEXT.controls)} px={2.5} /></button>
            </>
          ) : (
            <button onClick={() => setPage("main")}><Carved text={l(TEXT.back)} px={2.5} /></button>
          )}
        </nav>
        {IS_TOUCH && phase === "title" && <p className="fps-line">{l(TEXT.desktop)}</p>}
      </section>
    </main>
  );
}

export function Menus({ ready, progress }: { ready: boolean; progress: number }) {
  const phase = useSession((s) => s.phase);
  return phase === "playing" ? null : <Menu key={phase} phase={phase} ready={ready} progress={progress} />;
}
