import { validSlug } from './slug';

type SlugPartnerInput = {
  full_name?: string | null;
  nickname?: string | null;
};

function normalizeSlugSegment(value: string) {
  return value
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function preferredName(partner: SlugPartnerInput) {
  const nickname = partner.nickname?.trim();
  if (nickname) return nickname;
  const fullName = partner.full_name?.trim() ?? '';
  return fullName.split(/\s+/)[0] ?? '';
}

export function suggestWeddingSlug(
  partners: readonly SlugPartnerInput[],
): string | null {
  const parts = partners
    .map((partner) => normalizeSlugSegment(preferredName(partner)))
    .filter(Boolean);
  if (parts.length === 0) return null;
  const candidate = parts
    .join('-and-')
    .slice(0, 70)
    .replace(/^-+|-+$/g, '');
  return validSlug(candidate) && candidate !== 'and' ? candidate : null;
}

export function buildAutomaticSlug(
  partners: readonly SlugPartnerInput[],
  suffix: () => string = () => crypto.randomUUID().slice(0, 8),
) {
  return suggestWeddingSlug(partners) ?? `wedding-${suffix()}`;
}
