// One quiet line, once on this device: what else the launcher is for. Goes away by itself, or when they do it.
import { useEffect, useRef, useState } from "react";
import { useL10n } from "../../i18n";
import { on } from "../core/events";
import { clock } from "../core/system";
import { DEMO } from "../core/demo";
import { TEXT } from "./text";
import { useTick } from "./state";
import "./hint.css";

const KEY = "mayan-shooter-launcher-hint";
const SECONDS = 7;

function told() {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}
function remember() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    /* private mode */
  }
}

export function Hint() {
  const l = useL10n();
  const [shown, setShown] = useState(false);
  const until = useRef(0);
  useEffect(() => {
    if (DEMO) return;
    let done = told();
    const finish = () => {
      if (!done) remember();
      done = true;
    };
    const off = [
      on("weapon:switched", ({ weapon }) => {
        if (weapon !== "eclipse") return setShown(false);
        if (done) return;
        finish();
        until.current = clock.time + SECONDS;
        setShown(true);
      }),
      on("player:thrown", () => {
        finish();
        setShown(false);
      }),
      on("session:reset", () => setShown(false)),
    ];
    return () => off.forEach((f) => f());
  }, []);
  useTick(() => void (shown && clock.time > until.current && setShown(false)));
  return <p className={`fps-hint ${shown ? "on" : ""}`}>{l(TEXT.launcherHint)}</p>;
}
