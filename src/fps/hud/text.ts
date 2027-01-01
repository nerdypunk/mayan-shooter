// Interface text. Spanish first, English at the same time.
import type { L10n } from "../../i18n";

const t = (es: string, en: string): L10n => ({ es, en });
export const TEXT = {
  title: t("Copán FPS", "Copán FPS"),
  play: t("Jugar", "Play"),
  loading: t("Construyendo Copán…", "Building Copán…"),
  paused: t("Pausa", "Paused"),
  resume: t("Seguir", "Resume"),
  restart: t("Empezar de nuevo", "Restart"),
  dead: t("Caíste", "You died"),
  won: t("Arena despejada", "Arena cleared"),
  explore: t("Seguir explorando", "Keep exploring"),
  health: t("Vida", "Health"),
  armor: t("Armadura", "Armor"),
  wave: t("Oleada", "Wave"),
  left: t("Quedan", "Left"),
  cleared: t("Despejado", "Cleared"),
  sensitivity: t("Sensibilidad", "Sensitivity"),
  volume: t("Volumen", "Volume"),
  desktop: t("Por ahora necesitás teclado y mouse.", "For now you need a keyboard and mouse."),
  keys: t(
    "WASD moverte · Mouse mirar · Clic disparar · Espacio saltar (dos veces en el aire) · Shift correr más · Esc pausa",
    "WASD move · Mouse look · Click fire · Space jump (again in the air) · Shift sprint · Esc pause",
  ),
};
