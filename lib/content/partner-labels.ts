type PartnerIdentity = {
  role_label?: string | null;
  full_name?: string | null;
  nickname?: string | null;
};

export type PartnerLabels = {
  group: string;
  role: string;
  fullName: string;
  nickname: string;
  socialHandle: string;
  parentAttribution: string;
  portrait: string;
};

export const ROLE_SUGGESTIONS = [
  'Bride',
  'Groom',
  'Partner',
  'Mempelai Wanita',
  'Mempelai Pria',
] as const;

const ORDINALS = ['First', 'Second'] as const;

function clean(value?: string | null) {
  return value?.trim() ?? '';
}

function positionLabel(index: number, role: string) {
  const ordinal = ORDINALS[index] ?? 'Other';
  return `${ordinal} ${(role || 'partner').toLowerCase()}`;
}

function distinctIdentities(partners: readonly PartnerIdentity[]) {
  const nicks = partners.map((p) => clean(p.nickname));
  const fulls = partners.map((p) => clean(p.full_name));
  const sameNick =
    nicks.length === 2 &&
    Boolean(nicks[0]) &&
    nicks[0].toLowerCase() === nicks[1].toLowerCase();
  const sameFull =
    fulls.length === 2 &&
    Boolean(fulls[0]) &&
    fulls[0].toLowerCase() === fulls[1].toLowerCase();

  return partners.map((_, index) => {
    const nick = nicks[index];
    const full = fulls[index];
    if (nick && !sameNick) return nick;
    if (full && !sameFull) return full;
    return '';
  });
}

function resolveGroup(
  index: number,
  role: string,
  identity: string,
  sameRole: boolean,
) {
  if (!role) return identity || positionLabel(index, 'partner');
  if (!sameRole) return role;
  if (identity) return `${role} (${identity})`;
  return positionLabel(index, role);
}

export function derivePartnerLabels(
  partners: readonly PartnerIdentity[],
): PartnerLabels[] {
  const roles = partners.map((p) => clean(p.role_label));
  const sameRole =
    roles.length === 2 &&
    Boolean(roles[0]) &&
    roles[0].toLowerCase() === roles[1].toLowerCase();
  const identities = distinctIdentities(partners);

  return partners.map((_, index) => {
    const group = resolveGroup(
      index,
      roles[index],
      identities[index],
      sameRole,
    );
    return {
      group,
      role: `${group} role`,
      fullName: `${group} full name`,
      nickname: `${group} nickname`,
      socialHandle: `${group} social handle (optional)`,
      parentAttribution: `${group} parent attribution (optional)`,
      portrait: `${group} portrait`,
    };
  });
}
