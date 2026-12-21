type GuestAbuseEvent =
  | 'invalid_token_rate_limited'
  | 'invalid_token_throttled'
  | 'rsvp_rate_limited'
  | 'wish_honeypot_triggered'
  | 'wish_dwell_rejected'
  | 'wish_rate_limited'
  | 'wish_burst_quarantined';

interface GuestAbuseLogEntry {
  event: GuestAbuseEvent;
  bucket: string;
  ipHash: string;
  weddingId: string | null;
  path: string;
}

export function logGuestAbuse(entry: GuestAbuseLogEntry): void {
  console.warn(
    JSON.stringify({
      event: entry.event,
      bucket: entry.bucket,
      ipHash: entry.ipHash,
      weddingId: entry.weddingId,
      path: entry.path,
    }),
  );
}
