// Interface text. Spanish first, English at the same time.
import type { L10n } from "../../i18n";

const t = (es: string, en: string): L10n => ({ es, en });
export const TEXT = {
  title: t("Copán FPS", "Copán FPS"),
  tagline: t("El sol se apagó. Xibalbá subió a la plaza.", "The sun went out. Xibalba climbed into the plaza."),
  play: t("Jugar", "Play"),
  loading: t("Construyendo Copán", "Building Copán"),
  paused: t("Pausa", "Paused"),
  resume: t("Seguir", "Resume"),
  restart: t("Empezar de nuevo", "Restart"),
  retry: t("Otra vez", "Try again"),
  dead: t("Caíste", "You fell"),
  deadLine: t("Xibalbá se queda con la plaza. Por ahora.", "Xibalba keeps the plaza. For now."),
  won: t("Copán es tuyo", "Copán is yours"),
  wonLine: t("Xibalbá volvió abajo.", "Xibalba went back below."),
  explore: t("Seguir explorando", "Keep exploring"),
  settings: t("Ajustes", "Settings"),
  controls: t("Controles", "Controls"),
  back: t("Volver", "Back"),
  health: t("Vida", "Health"),
  armor: t("Armadura", "Armor"),
  ammo: t("Munición", "Ammo"),
  noAmmo: t("Sin munición", "Out of ammo"),
  wave: t("Oleada", "Wave"),
  lastWave: t("Última oleada", "Last wave"),
  left: t("Quedan", "Left"),
  next: t("Siguiente", "Next"),
  cleared: t("Despejado", "Cleared"),
  newWeapon: t("Arma nueva", "New weapon"),
  finish: t("Rematar", "Finish"),
  lowHealth: t("Vida baja: rematá para curarte", "Low health: finish enemies to heal"),
  kills: t("Derrotados", "Kills"),
  finishers: t("Remates", "Finishers"),
  time: t("Tiempo", "Time"),
  sensitivity: t("Sensibilidad del mouse", "Mouse sensitivity"),
  invertY: t("Invertir vertical", "Invert vertical"),
  fov: t("Campo de visión", "Field of view"),
  volume: t("Volumen", "Volume"),
  music: t("Música", "Music"),
  quality: t("Calidad gráfica", "Graphics quality"),
  auto: t("Auto", "Auto"),
  high: t("Alta", "High"),
  low: t("Baja", "Low"),
  showFps: t("Mostrar FPS", "Show FPS"),
  language: t("Idioma", "Language"),
  yes: t("Sí", "Yes"),
  no: t("No", "No"),
  desktop: t("Por ahora necesitás teclado y mouse.", "For now you need a keyboard and mouse."),
};

export const PICKUP_TEXT: Record<string, L10n> = { health: TEXT.health, armor: TEXT.armor, ammo: TEXT.ammo };

const click = t("Clic", "Click");
const wheel = t("rueda", "wheel");
export const CONTROLS: [L10n, L10n][] = [
  [t("WASD", "WASD"), t("Moverte", "Move")],
  [t("Mouse", "Mouse"), t("Mirar", "Look")],
  [click, t("Disparar", "Fire")],
  [t("Espacio", "Space"), t("Saltar, otra vez en el aire", "Jump, again in the air")],
  [t("Shift", "Shift"), t("Correr más", "Run faster")],
  [t("F", "F"), t("Rematar a un enemigo aturdido", "Finish a staggered enemy")],
  [t("G", "G"), t("Sacar munición", "Burst for ammo")],
  [t(`1 2 3 o ${wheel.es}`, `1 2 3 or ${wheel.en}`), t("Cambiar de arma", "Switch weapon")],
  [t("Esc", "Esc"), t("Pausa", "Pause")],
];
