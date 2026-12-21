export function isRsvpDeadlinePassed(
  deadlineIso: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!deadlineIso) return false;
  const parsed = Date.parse(deadlineIso);
  return Number.isFinite(parsed) && nowMs > parsed;
}
