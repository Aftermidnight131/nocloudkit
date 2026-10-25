import da from './da.json';
import en from './en.json';
import type { Lang } from '../config/routes';

export type Dict = typeof da;

const DICTS: Record<Lang, Dict> = { da, en };

export function getDict(lang: Lang): Dict {
  return DICTS[lang];
}

export { fmt } from './format';

export type ToolId = keyof Dict['tools'];
