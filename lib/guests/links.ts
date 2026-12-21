const DEFAULT_ID_TEMPLATE =
  'Halo {guest_name}, kami dengan senang hati mengundang Anda ke pernikahan {couple_name}. Buka undangan personal Anda di sini: {link}';

const DEFAULT_EN_TEMPLATE =
  'Hi {guest_name}, you are warmly invited to the wedding of {couple_name}. View your personal invitation here: {link}';

export function defaultWhatsappTemplate(locale: string): string {
  return locale === 'en' ? DEFAULT_EN_TEMPLATE : DEFAULT_ID_TEMPLATE;
}

export function sanitizeToName(value: string): string {
  return Array.from(value.replace(/[\p{Cc}\p{Cf}]/gu, '').trim())
    .slice(0, 80)
    .join('')
    .trim();
}

export function buildInviteUrl(
  origin: string,
  slug: string,
  token: string,
): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/wedding/${encodeURIComponent(slug)}?invite=${encodeURIComponent(token)}`;
}

export function buildBaseToUrl(
  origin: string,
  slug: string,
  rawName: string,
): string {
  const base = origin.replace(/\/+$/, '');
  const cleanName = sanitizeToName(rawName);
  const path = `${base}/wedding/${encodeURIComponent(slug)}`;
  return cleanName ? `${path}?to=${encodeURIComponent(cleanName)}` : path;
}

export function formatCoupleNames(
  partners: unknown,
  fallbackSlug: string,
): string {
  if (!Array.isArray(partners)) return fallbackSlug;
  const names = partners
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return '';
      const record = entry as Record<string, unknown>;
      const nick =
        typeof record.nickname === 'string' ? record.nickname.trim() : '';
      const full =
        typeof record.full_name === 'string' ? record.full_name.trim() : '';
      return nick || full;
    })
    .filter(Boolean);
  return names.length > 0 ? names.join(' & ') : fallbackSlug;
}

export function interpolateWhatsappTemplate(
  template: string,
  vars: { guestName: string; coupleName: string; link: string },
  locale: string,
): string {
  const source = template.trim() || defaultWhatsappTemplate(locale);
  return source
    .replaceAll('{guest_name}', vars.guestName)
    .replaceAll('{couple_name}', vars.coupleName)
    .replaceAll('{link}', vars.link);
}

export function normalizeWhatsappPhone(
  phone: string | null | undefined,
): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

export function buildWhatsappUrl(
  phone: string | null | undefined,
  message: string,
): string {
  const digits = normalizeWhatsappPhone(phone);
  const encoded = encodeURIComponent(message);
  return digits
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
