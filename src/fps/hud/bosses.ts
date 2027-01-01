// Enemies big enough for their own health bar.
import type { L10n } from "../../i18n";

export const BOSSES: Record<string, L10n> = { coloso: { es: "El Coloso", en: "The Colossus" } };
export const isBoss = (kind: string) => kind in BOSSES;
