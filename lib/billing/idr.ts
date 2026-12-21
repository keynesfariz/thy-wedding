// Deterministic integer-IDR formatter identical across server and browser ICU versions.
export function formatIdr(amount: number): string {
  const value = Math.trunc(amount);
  const abs = Math.abs(value);
  const formatted = String(abs).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return value < 0 ? `-Rp\u00a0${formatted}` : `Rp\u00a0${formatted}`;
}
