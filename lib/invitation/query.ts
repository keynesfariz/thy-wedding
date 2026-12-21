export function extractInviteToken(query: string | undefined): string {
  if (!query) return '';
  return new URLSearchParams(query).get('invite') ?? '';
}
