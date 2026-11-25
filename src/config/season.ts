// Sæsonfremhævninger på forsiden (besked 028): en lille boks i en periode hvert år, der forsvinder af sig selv.
// Datoerne er MM-DD og gælder begge dage med. Ret kun her.
import type { Lang } from './routes';

export interface Season {
  /** Nøgle i sprogfilen: home.season.<id>. */
  id: string;
  /** De forsider, boksen vises på. */
  langs: Lang[];
  from: string;
  to: string;
  /** Værktøjer, der linkes til. */
  tools: string[];
}

export const SEASONS: Season[] = [{ id: 'julebanko', langs: ['da'], from: '11-01', to: '12-31', tools: ['bingo', 'word-bingo'] }];

/** Er datoen i perioden? (Perioder hen over nytår, fx 12-01–01-15, virker også.) */
export function inSeason(season: Pick<Season, 'from' | 'to'>, date: Date): boolean {
  const md = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return season.from <= season.to ? md >= season.from && md <= season.to : md >= season.from || md <= season.to;
}
