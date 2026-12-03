export function formatTerm(term = '') {
  const match = /^(\d{4})-(winter|spring|summer|fall)$/.exec(term);
  if (!match) return term;
  const season = match[2];
  return `${season[0].toUpperCase()}${season.slice(1)} ${match[1]}`;
}
