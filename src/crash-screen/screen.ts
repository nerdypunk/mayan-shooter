// The crash screen. vite.config.ts writes this file, screen.css and the font into index.html, so it is on the page
// before anything else and works when a file is missing, the 3D scene is dead or React is gone.
// That is why it imports nothing and why it is a plain script: the rest of the game reaches it as
// `window.crashScreen` (typed in src/crash.ts).
(() => {
  type Kind = "error" | "gpu" | "no-webgl" | "files" | "offline";
  type Text = Record<"es" | "en", string>;

  const t = (es: string, en: string): Text => ({ es, en });
  const SAYS: Record<Kind, [Text, Text]> = {
    error: [
      t("El juego se cayó", "The game crashed"),
      t("Algo falló y la partida no puede seguir. Recargá para volver a jugar.", "Something broke and the run can't go on. Reload to play again."),
    ],
    gpu: [
      t("Se perdió la imagen", "The picture is gone"),
      t("El navegador perdió la tarjeta gráfica. A veces vuelve sola; si no, recargá.", "The browser lost the graphics card. Sometimes it comes back by itself; if not, reload."),
    ],
    "no-webgl": [
      t("Sin gráficos 3D", "No 3D graphics"),
      t("El juego necesita WebGL 2 y este navegador no lo pudo iniciar. Activá la aceleración por hardware en los ajustes del navegador, o probá con otro, y recargá.", "The game needs WebGL 2 and this browser couldn't start it. Turn on hardware acceleration in the browser's settings, or try another one, and reload."),
    ],
    files: [
      t("El juego no cargó", "The game didn't load"),
      t("No se pudo descargar un archivo del juego. Revisá tu conexión y recargá.", "One of the game's files couldn't be downloaded. Check your connection and reload."),
    ],
    offline: [
      t("Sin conexión", "No connection"),
      t("Faltan archivos del juego y no hay internet. Conectate y recargá.", "Some of the game's files are missing and there is no internet. Connect and reload."),
    ],
  };
  const SAY = {
    reload: t("Recargar", "Reload"),
    details: t("Detalles del error", "Error details"),
    private: t("No se envía nada. Copialos y mandáselos a quien hizo el juego.", "Nothing is sent. Copy them and send them to whoever made the game."),
    copy: t("Copiar", "Copy"),
    copied: t("Copiado", "Copied"),
    byHand: t("Copialo con Ctrl+C", "Copy it with Ctrl+C"),
    back: t("Volver", "Back"),
    keys: t("↑ ↓ elegir · Enter entrar · Esc volver", "↑ ↓ choose · Enter select · Esc back"),
  };

  // The same choice as state/useGame.ts. From here on <html lang> says it, and the game keeps it up to date.
  const page = document.documentElement;
  try {
    const wanted = [localStorage.getItem("cq-lang"), ...navigator.languages].map((l) => l?.toLowerCase().slice(0, 2));
    page.lang = wanted.find((l) => l === "es" || l === "en") ?? "es";
  } catch {
    page.lang = "es";
  }

  const CHUNK = /dynamically imported module|importing a module script failed|unable to preload|error loading dynamically/i;
  const NO_WEBGL = /webgl.*(creat|support)|creat\w*.*webgl/i;
  const describe = (e: unknown): string => {
    if (!(e instanceof Error)) return String(e);
    const stack = e.stack ?? "";
    const own = stack.includes(e.message) ? stack : `${e.name}: ${e.message}\n${stack}`;
    return e.cause ? `${own.trim()}\nCaused by: ${describe(e.cause)}` : own.trim();
  };

  const facts: Record<string, () => string> = {};
  /** The last different errors, whether or not they were fatal. */
  const log: { text: string; times: number; at: number }[] = [];
  const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
  function note(text: string) {
    const same = log.find((l) => l.text === text);
    if (same) return void same.times++;
    log.push({ text, times: 1, at: performance.now() });
    if (log.length > 8) log.splice(1, 1); // the first one is usually the cause
  }

  function graphics() {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : "no WebGL 2";
  }
  function report(kind: Kind, what: string, error: unknown) {
    const memory = (performance as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
    const mb = (n: number) => Math.round(n / 1048576);
    const rows: [string, () => string][] = [
      ["Build", () => "__BUILD__"],
      ["When", () => `${new Date().toISOString()}, ${clock(performance.now())} after opening the page`],
      ["Browser", () => navigator.userAgent],
      ["Graphics", graphics],
      ["Window", () => `${innerWidth}×${innerHeight} at ${devicePixelRatio}, ${navigator.onLine ? "online" : "offline"}, ${page.lang}`],
      ...(memory ? [["Memory", () => `${mb(memory.usedJSHeapSize)} of ${mb(memory.jsHeapSizeLimit)} MB`] as [string, () => string]] : []),
      ["Page", () => location.href],
      ...Object.entries(facts).filter(([name]) => name !== "Graphics"),
    ];
    const lines = rows.map(([name, read]) => {
      try {
        return `${name}: ${(name === "Graphics" && facts.Graphics?.()) || read()}`;
      } catch {
        return `${name}: ?`;
      }
    });
    const main = error === undefined ? "" : describe(error);
    const others = log.filter((l) => l.text !== main).map((l) => `[${clock(l.at)}${l.times > 1 ? `, ${l.times} times` : ""}] ${l.text}`);
    return [`Mayan Shooter: ${what} (${kind})`, main, lines.join("\n"), others.length && `Other errors:\n${others.join("\n")}`].filter(Boolean).join("\n\n");
  }

  let box: HTMLElement | null = null;
  let shown: Kind | null = null;
  /** Nobody meant to press a button that appeared under a finger still firing or jumping. */
  const GRACE_MS = 600;

  function build(kind: Kind, details: string) {
    const say = (text: Text) => text[page.lang === "en" ? "en" : "es"];
    const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text: string, ...inside: Node[]) => {
      const el = document.createElement(tag);
      el.className = cls;
      el.textContent = text;
      el.append(...inside);
      return el;
    };
    const since = performance.now();
    const button = (cls: string, text: Text, act: () => void) => {
      const b = make("button", cls, say(text));
      b.type = "button";
      b.onclick = () => performance.now() - since > GRACE_MS && act();
      b.onmouseenter = () => b.focus({ preventScroll: true });
      return b;
    };

    const go = button("go", SAY.reload, () => location.reload());
    const open = button("", SAY.details, () => turn(true));
    const front = make("main", "", "", make("p", "name", "MAYAN SHOOTER"), make("h1", "", say(SAYS[kind][0])), make("p", "line", say(SAYS[kind][1])), go);

    const text = make("pre", "", details);
    text.tabIndex = 0;
    const copy = button("", SAY.copy, async () => {
      let done = true;
      try {
        await navigator.clipboard.writeText(details);
      } catch {
        // An embedded page or an old browser: select it, so the plain copy works.
        getSelection()?.selectAllChildren(text);
        done = document.execCommand("copy");
        if (done) getSelection()?.removeAllRanges();
      }
      copy.textContent = say(done ? SAY.copied : SAY.byHand);
    });
    const nav = make("nav", "", "", copy, button("", SAY.back, () => turn(false)));
    const back = make("main", "details", "", make("p", "name", "MAYAN SHOOTER"), make("h1", "", say(SAY.details)), make("p", "line", say(SAY.private)), text, nav);

    const el = make("div", "", "", front, back, make("footer", "", "", open, make("span", "", say(SAY.keys))));
    el.id = "crash";
    el.setAttribute("role", "alertdialog");
    el.setAttribute("aria-label", say(SAYS[kind][0]));
    function turn(details: boolean) {
      front.hidden = open.hidden = details;
      back.hidden = !details;
      copy.textContent = say(SAY.copy);
      (details ? copy : go).focus({ preventScroll: true });
      el.scrollTop = 0;
    }
    el.onkeydown = (e) => {
      // The game listens on the window, and keeps Space and the arrows for itself.
      e.stopPropagation();
      if (e.repeat && (e.key === "Enter" || e.key === " ")) return e.preventDefault();
      if (e.key === "Escape" && !back.hidden) return turn(false);
      const across = back.hidden ? 0 : ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key];
      const step = across || ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key];
      if (!step || (document.activeElement === text && !across)) return;
      e.preventDefault();
      const all = [...el.querySelectorAll("button")].filter((b) => !b.closest("[hidden]"));
      all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length].focus();
    };
    return { el, turn };
  }

  // A capture that was still on its way when the game died would take the mouse from the button.
  const freeMouse = () => void (shown && document.pointerLockElement && document.exitPointerLock());
  document.addEventListener("pointerlockchange", freeMouse);

  const game = () => document.getElementById("root");
  const screen = {
    facts,
    note,
    get shown() {
      return shown;
    },
    /** The first failure stays: what follows is usually its consequence. */
    show(kind: Kind, what: string, error?: unknown) {
      if (shown && shown !== "gpu") return;
      box?.remove();
      const told = error === undefined ? what : describe(error);
      if (kind === "error" && NO_WEBGL.test(told)) kind = "no-webgl";
      if (kind === "error" && CHUNK.test(told)) kind = "files";
      if (kind === "files" && !navigator.onLine) kind = "offline";
      shown = kind;
      const { el, turn } = build(kind, report(kind, what, error));
      box = el;
      game()?.setAttribute("inert", "");
      document.body.append(el);
      freeMouse();
      turn(false);
    },
    hide() {
      box?.remove();
      box = shown = null;
      game()?.removeAttribute("inert");
    },
    /** Set once the game's own guard (src/crash.ts) is listening. Until then any failure means nothing will start. */
    started: false,
  };
  window.crashScreen = screen;

  const ours = (url: string) => url.startsWith(location.origin);
  const onBody = (show: () => void) => (document.body ? show() : addEventListener("DOMContentLoaded", show, { once: true }));
  window.addEventListener(
    "error",
    (e) => {
      const el = e.target;
      if (e instanceof ErrorEvent) {
        note(describe(e.error ?? e.message));
        if (!screen.started && ours(e.filename)) onBody(() => screen.show("error", "the game could not start", e.error ?? e.message));
        return;
      }
      const url = el instanceof HTMLScriptElement ? el.src : el instanceof HTMLLinkElement ? el.href : "";
      if (!ours(url)) return;
      note(`Missing: ${url}`);
      if (!screen.started && (el as HTMLLinkElement).rel !== "modulepreload" && (el as HTMLLinkElement).rel !== "icon") onBody(() => screen.show("files", `could not load ${url}`));
    },
    true,
  );
  window.addEventListener("unhandledrejection", (e) => note(describe(e.reason)));
  // Says why the browser refused WebGL, which the error itself doesn't.
  document.addEventListener("webglcontextcreationerror", (e) => note(`WebGL refused: ${(e as WebGLContextEvent).statusMessage || "no reason given"}`), true);
})();
