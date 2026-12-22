export function isRsvpDeadlinePassed(
  deadlineIso: string | null | undefined,
  nowMs?: number,
): boolean {
  if (!deadlineIso) return false;
  const parsed = Date.parse(deadlineIso);
  return Number.isFinite(parsed) && (nowMs ?? Date.now()) > parsed;
}
