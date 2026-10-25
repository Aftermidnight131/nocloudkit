/** Erstatter `{navn}` i en tekst med værdier. Ligger for sig selv, så klientscripts ikke trækker sprogfilerne med. */
export function fmt(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, key: string) => (key in vars ? String(vars[key]) : m));
}
