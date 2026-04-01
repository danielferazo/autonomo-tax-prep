// ─── Formatting utilities ───────────────────────────────────────────────────────
export function fmtNum(n) {
  return Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function fmtEur(n) {
  return '€' + fmtNum(n);
}
