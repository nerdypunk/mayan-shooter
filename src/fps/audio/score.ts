export const score = {
  mandibula: { title: "Mandíbula", bpm: 150, bars: 64 },
  pedernal: { title: "Pedernal", bpm: 180, bars: 72 },
  ceniza: { title: "Ceniza", bpm: 132, bars: 56 },
  coloso: { title: "Coloso", bpm: 164, bars: 72 },
} as const;
export type Piece = keyof typeof score;
export const pieces = Object.keys(score) as Piece[];
export const stems = ["pulse", "amp", "ritual"] as const;
export const levels = [
  [0, 0, 0, 1],
  [.54, .18, .35, .48],
  [.59, .47, .38, .13],
  [.62, .63, .66, .08],
];
const urls = import.meta.glob<string>("./record/stems/*.ogg", { eager: true, import: "default", query: "?url" });
export const audioFile = (key: string) => urls[`./record/stems/${key}.ogg`];
