const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

/** 950 → "950", 12_345 → "12.3K", 1e40 → "1.00e40". */
export function formatNumber(n: number, decimals = 0): string {
  if (n < 1000) {
    // Floor, so the counter never shows a token you cannot spend yet.
    const f = 10 ** decimals;
    return (Math.floor(n * f + 1e-9) / f).toFixed(decimals && n < 100 && n % 1 !== 0 ? decimals : 0);
  }
  let tier = Math.floor(Math.log10(n) / 3);
  let value = n / 1000 ** tier;
  if (value >= 999.5) { value /= 1000; tier++; }
  const suffix = SUFFIXES[tier];
  if (suffix === undefined) return n.toExponential(2).replace('+', '');
  return (value < 10 ? value.toFixed(2) : value < 100 ? value.toFixed(1) : value.toFixed(0)) + suffix;
}

/** Prices round up: what you read is always enough to pay. */
export function formatCost(n: number): string {
  if (n < 1000) return String(Math.ceil(n - 1e-9));
  const unit = 10 ** (Math.floor(Math.log10(n)) - 2); // Three digits are shown.
  return formatNumber(Math.ceil(n / unit - 1e-9) * unit);
}

const BYTES = ['GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

export function formatMemory(gb: number): string {
  let tier = 0;
  while (gb >= 1000 && tier < BYTES.length - 1) { gb /= 1000; tier++; }
  return `${gb >= 100 ? gb.toFixed(0) : String(Number(gb.toFixed(1)))} ${BYTES[tier]}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.ceil(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  if (s < 86_400 * 100) return `${Math.floor(s / 86_400)}d ${Math.floor((s % 86_400) / 3600)}h`;
  return 'ages';
}

export function formatPercent(fraction: number): string {
  const p = fraction * 100;
  return `${p > 0 && p < 1 ? '<1' : Math.round(p)}%`;
}
