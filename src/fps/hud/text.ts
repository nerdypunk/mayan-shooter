// Interface text. Spanish first, English at the same time.
import type { L10n } from "../../i18n";
import { GAME_TITLE } from "./brand";

const t = (es: string, en: string): L10n => ({ es, en });
export const TEXT = {
  title: t(GAME_TITLE, GAME_TITLE),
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
  credits: t("Créditos", "Credits"),
  creditsMusic: t("La música está tocada con grabaciones de instrumentos reales. Las cortamos, afinamos y mezclamos.", "The music is played with recordings of real instruments. We cut, tuned and mixed them."),
  creditsRest: t("El resto de las fuentes y licencias está en THIRD_PARTY_NOTICES.md, en el código del juego.", "Every other source and licence is in THIRD_PARTY_NOTICES.md, in the game's code."),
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
  lowHealth: t("Vida baja · Rematá para curarte", "Low health · Finish enemies to heal"),
  kills: t("Derrotados", "Kills"),
  finishers: t("Remates", "Finishers"),
  time: t("Tiempo", "Time"),
  sensitivity: t("Sensibilidad del mouse", "Mouse sensitivity"),
  invertY: t("Invertir vertical", "Invert vertical"),
  fov: t("Campo de visión", "Field of view"),
  volume: t("Volumen", "Volume"),
  music: t("Música", "Music"),
  cameraShake: t("Temblor de cámara", "Camera shake"),
  off: t("Apagado", "Off"),
  cameraShakeHint: t("Bajalo si los golpes te marean.", "Lower it if the hits make you queasy."),
  quality: t("Calidad gráfica", "Graphics quality"),
  auto: t("Auto", "Auto"),
  high: t("Alta", "High"),
  low: t("Baja", "Low"),
  showFps: t("Mostrar FPS", "Show FPS"),
  language: t("Idioma", "Language"),
  yes: t("Sí", "Yes"),
  no: t("No", "No"),
  desktop: t("Por ahora necesitás teclado y mouse.", "For now you need a keyboard and mouse."),
  place: t("Copán, Honduras · Noche del eclipse", "Copán, Honduras · Night of the eclipse"),
  sealed: t("Arena sellada", "Arena sealed"),
  incoming: t("Vienen más", "More incoming"),
  allDead: t("Sin enemigos a la vista", "No enemies in sight"),
  weakPoint: t("Punto débil", "Weak point"),
  ready: t("Listo", "Ready"),
  tool: t("Cosecha", "Harvest"),
  arenas: t("Arenas", "Arenas"),
  damageTaken: t("Daño recibido", "Damage taken"),
  report: t("Parte de la noche", "Night report"),
  aim: t("Puntería", "Aim"),
  picture: t("Imagen", "Picture"),
  sound: t("Sonido", "Sound"),
  general: t("General", "General"),
  reducedMotion: t("Menos movimiento", "Reduced motion"),
  reducedMotionHint: t("Quita temblores, barridos y pulsos.", "Removes shakes, sweeps and pulses."),
  hint: t("↑ ↓ elegir · Enter entrar · Esc volver", "↑ ↓ choose · Enter select · Esc back"),
  clickToStart: t("Entrá a la plaza", "Enter the plaza"),
  ownTab: t("Abrir en su propia pestaña", "Open in its own tab"),
  mouseTitle: t("Este panel no suelta el mouse", "This panel keeps the mouse"),
  mouseBody: t(
    "Para apuntar, el juego necesita capturar el mouse, y la página que lo envuelve no lo permite. Abrilo en su propia pestaña y se juega normal.",
    "To aim, the game has to capture the mouse, and the page around it doesn't allow that. Open it in its own tab and it plays as it should.",
  ),
  mouseRetry: t("Probar de nuevo aquí", "Try again here"),
  survived: t("Aguantaste", "You lasted"),
  best: t("Mejor", "Best"),
  newBest: t("Nuevo récord", "New best"),
  goal: t("Objetivo", "Objective"),
  above: t("arriba", "up"),
  below: t("abajo", "down"),
  shards: t("Soles", "Suns"),
  move: t("¡Movete! Te están cercando", "Move! They are closing in"),
  eclipse: t("Eclipse", "Eclipse"),
  totalEclipse: t("Eclipse total", "Total eclipse"),
  noBreath: t("Sin respiro hasta el próximo sol", "No breather until the next sun"),
  calm: t("Calma", "Calm"),
  power: t("Poder", "Power"),
  chain: t("Cadena", "Chain"),
  bestChain: t("Mejor cadena", "Best chain"),
  framed: t("¿El mouse no responde? Abrí el juego en su propia pestaña", "Mouse not responding? Open the game in its own tab"),
};

/** Names for arenas the HUD hears about before arenas/data.ts lists them. */
export const ARENA_NAMES: Record<string, L10n> = {
  "ball-court": t("Juego de Pelota", "Ball Court"),
  ballcourt: t("Juego de Pelota", "Ball Court"),
  acropolis: t("Acrópolis", "Acropolis"),
  plaza: t("Gran Plaza", "Great Plaza"),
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

/** What an objective gives, and its colour in the world (encounters/SurvivalVisuals.tsx), so marker and shard match. */
export const REWARDS: Record<string, { name: L10n; color: string }> = {
  ammo: { name: TEXT.ammo, color: "#ffb02e" },
  health: { name: TEXT.health, color: "#ff4a5c" },
  armor: { name: TEXT.armor, color: "#3cc7ff" },
  calm: { name: TEXT.calm, color: "#fff2b8" },
  power: { name: TEXT.power, color: "#2ff0a0" },
};

/** Who recorded what the music is played with: the three whose licence (CC BY 4.0) asks for it. The names stay as their authors wrote them. */
export const CREDITS: { what: L10n; who: string; name: string; url: string }[] = [
  { what: t("Batería", "Drums"), who: "Drum samples provided by DrumGizmo.org · Lars Muldjord", name: "MuldjordKit 3", url: "https://drumgizmo.org/wiki/doku.php?id=kits:muldjordkit" },
  { what: t("Guitarra y parlantes", "Guitar and speakers"), who: "Marco Fiorini, Nicolas Brochec, Joakim Borg, Riccardo Pasini", name: "EG-IPT Dataset", url: "https://doi.org/10.5281/zenodo.15205644" },
  { what: t("Amplificador", "Amplifier"), who: "Štěpán Miklánek, Alec Wright, Vesa Välimäki, Jiří Schimmel", name: "Marshall JVM 410H Dataset", url: "https://doi.org/10.5281/zenodo.7970723" },
];
