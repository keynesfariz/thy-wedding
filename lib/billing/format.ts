export function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

export function formatBillingRpcError(
  error: { code?: string; message?: string },
  duplicateMessage: string,
  fallback: string,
): string {
  if (error.code === '23505') {
    return duplicateMessage;
  }
  if (error.message && error.message.length <= 140) {
    return error.message;
  }
  return fallback;
}
