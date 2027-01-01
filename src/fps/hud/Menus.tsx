// Title, pause, death and win screens.
import { useL10n } from "../../i18n";
import { LangToggle } from "../../ui/LangToggle";
import { IS_TOUCH } from "../../config";
import { useSession } from "../core/session";
import { setSettings, useSettings } from "../core/settings";
import { restart } from "../core/systems";
import { play } from "../player/input";
import { TEXT } from "./text";

const again = () => {
  restart();
  play();
};

function Sliders() {
  const l = useL10n();
  const { sensitivity, volume } = useSettings();
  return (
    <div className="fps-sliders">
      <label>
        {l(TEXT.sensitivity)}
        <input type="range" min={0.2} max={3} step={0.1} value={sensitivity} onChange={(e) => setSettings({ sensitivity: +e.target.value })} />
      </label>
      <label>
        {l(TEXT.volume)}
        <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setSettings({ volume: +e.target.value })} />
      </label>
    </div>
  );
}

export function Menus({ ready, progress }: { ready: boolean; progress: number }) {
  const l = useL10n();
  const phase = useSession((s) => s.phase);
  if (phase === "playing") return null;
  return (
    <main className={`fps-menu ${phase === "title" && !ready ? "solid" : ""}`}>
      <h1>{l({ title: TEXT.title, paused: TEXT.paused, dead: TEXT.dead, won: TEXT.won }[phase])}</h1>
      {phase === "title" && !ready && (
        <div className="fps-load">
          <p>{l(TEXT.loading)}</p>
          <div style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
      {phase === "title" && ready && <button onClick={play}>{l(TEXT.play)}</button>}
      {phase === "paused" && <button onClick={play}>{l(TEXT.resume)}</button>}
      {phase === "won" && <button onClick={play}>{l(TEXT.explore)}</button>}
      {phase !== "title" && <button onClick={again}>{l(TEXT.restart)}</button>}
      {(phase === "title" || phase === "paused") && (
        <>
          <p className="fps-keys">{l(TEXT.keys)}</p>
          {IS_TOUCH && <p className="fps-keys">{l(TEXT.desktop)}</p>}
          <Sliders />
          <LangToggle />
        </>
      )}
    </main>
  );
}
