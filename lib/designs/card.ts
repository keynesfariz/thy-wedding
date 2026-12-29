export type DesignCardProps = {
  id: string;
  weddingId: string;
  name: string;
  workingVersion: number | null;
  published?: number;
  thumbVersionId: string | null;
  isLivePublished: boolean;
  isOwner: boolean;
  tier: 'open' | 'exclusive';
  exclusiveBillingStatus: string;
  showcaseInGallery: boolean;
  remixCount: number;
};

type DesignRecord = {
  id: string;
  name: string;
  tier: string;
  exclusive_billing_status: string;
  showcase_in_gallery: boolean;
  remix_count: number;
  current_version_id: string | null;
  versions: { id: string; version_number: number }[];
};

type WeddingMeta = {
  id: string;
  status: string;
  published_design_version_id: string | null;
};

function findVersion(
  versions: { id: string; version_number: number }[],
  id: string | null,
) {
  return versions.find((version) => version.id === id);
}

export function toDesignCardProps(
  design: DesignRecord,
  wedding: WeddingMeta,
  isOwner: boolean,
): DesignCardProps {
  const working = findVersion(design.versions, design.current_version_id);
  const published = findVersion(
    design.versions,
    wedding.published_design_version_id,
  );
  const thumb = working ?? published;

  return {
    id: design.id,
    weddingId: wedding.id,
    name: design.name,
    workingVersion: working?.version_number ?? null,
    published: published?.version_number,
    thumbVersionId: thumb?.id ?? null,
    isLivePublished: wedding.status === 'published' && Boolean(published),
    isOwner,
    tier: design.tier === 'exclusive' ? 'exclusive' : 'open',
    exclusiveBillingStatus: design.exclusive_billing_status,
    showcaseInGallery: design.showcase_in_gallery,
    remixCount: design.remix_count,
  };
}
