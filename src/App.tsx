import { lazy, Suspense, useEffect } from "react";
import { importFresh } from "./staleReload";
import { useGame } from "./state/useGame";

// The 3D engine and the game are their own chunk, so the page paints before they arrive.
const Game = lazy(importFresh(() => import("./Game")));

export default function App() {
  const lang = useGame((s) => s.lang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <Suspense fallback={null}>
      <Game />
    </Suspense>
  );
}
