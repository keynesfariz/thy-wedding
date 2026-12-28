'use client';

import { Undo2 } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveContent } from '@/lib/content/actions';
import { FEATURE_NAMES } from '@/lib/content/feature-meta';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  CompactReorderHelp,
  CompactReorderRoot,
} from '@/components/compact-reorder';
import {
  DEDICATED_PAGE_KEYS,
  FIXED_BOTTOM_KEYS,
  FIXED_TOP_KEYS,
  FixedFeatureGroup,
  MovableFeatureRow,
  isMovableFeature,
  type FeatureRow,
  type RowSettings,
} from './home-order-rows';
import { useSerializedOrder } from './use-serialized-order';

function pickFeatures(byKey: Map<string, FeatureRow>, keys: readonly string[]) {
  return keys.flatMap((key) => {
    const item = byKey.get(key);
    return item ? [item] : [];
  });
}

export function HomeOrder({
  items,
  weddingId,
  owner,
}: {
  items: FeatureRow[];
  weddingId: string;
  owner: boolean;
}) {
  const router = useRouter();
  const helpId = useId();
  const byKey = new Map(items.map((item) => [item.feature_key, item]));
  const initialMovable = items
    .filter((item) => isMovableFeature(item.feature_key))
    .map((item) => item.feature_key);

  const { order, change, undo, message, failed } = useSerializedOrder(
    initialMovable,
    (keys) => saveContent(weddingId, { order: keys }),
  );

  const [syncedMap, setSyncedMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((item) => [item.feature_key, item.enabled])),
  );
  const [enabledMap, setEnabledMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((item) => [item.feature_key, item.enabled])),
  );
  const changedServerItems = items.filter(
    (item) => syncedMap[item.feature_key] !== item.enabled,
  );
  if (changedServerItems.length > 0) {
    const nextSynced = { ...syncedMap };
    const nextEnabled = { ...enabledMap };
    for (const item of changedServerItems) {
      nextSynced[item.feature_key] = item.enabled;
      nextEnabled[item.feature_key] = item.enabled;
    }
    setSyncedMap(nextSynced);
    setEnabledMap(nextEnabled);
  }
  const [busyMap, setBusyMap] = useState<Record<string, boolean>>({});
  const [toggleError, setToggleError] = useState<string | null>(null);

  async function handleToggle(item: FeatureRow, enabled: boolean) {
    const key = item.feature_key;
    const previous = enabledMap[key] ?? item.enabled;
    setToggleError(null);
    setEnabledMap((current) => ({ ...current, [key]: enabled }));
    setBusyMap((current) => ({ ...current, [key]: true }));
    try {
      const error = await saveContent(weddingId, { feature: key, enabled });
      if (error) {
        setEnabledMap((current) => ({ ...current, [key]: previous }));
        setToggleError(error);
      } else {
        router.refresh();
      }
    } catch {
      setEnabledMap((current) => ({ ...current, [key]: previous }));
      setToggleError('Unable to save visibility. Please try again.');
    } finally {
      setBusyMap((current) => ({ ...current, [key]: false }));
    }
  }

  const settings: RowSettings = {
    owner,
    enabledMap,
    busyMap,
    helpId,
    onToggle: handleToggle,
  };

  const topItems = pickFeatures(byKey, FIXED_TOP_KEYS);
  const bottomItems = pickFeatures(byKey, FIXED_BOTTOM_KEYS);
  const pageItems = pickFeatures(byKey, DEDICATED_PAGE_KEYS);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-5 pb-20 has-data-moving:**:data-home-order-status:invisible">
        <CompactReorderHelp id={helpId} />
        {toggleError && (
          <p role="alert" className="text-destructive text-sm">
            {toggleError}
          </p>
        )}
        <CompactReorderRoot
          aria-label="Home sections"
          value={order}
          onValueChange={change}
          getLabel={(key) => FEATURE_NAMES[key] ?? key}>
          {({ order: currentOrder, active }) => (
            <div className="grid items-start gap-6 lg:grid-cols-3">
              <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
                <div className="bg-card overflow-clip rounded-xl border">
                  <FixedFeatureGroup items={topItems} settings={settings} />
                  <ol aria-label="Home sections" className="divide-y border-y">
                    {currentOrder.map((key, index) => {
                      const item = byKey.get(key);
                      if (!item) return null;
                      return (
                        <MovableFeatureRow
                          key={key}
                          item={item}
                          index={index}
                          total={currentOrder.length}
                          active={active === key}
                          settings={settings}
                        />
                      );
                    })}
                  </ol>
                  <FixedFeatureGroup items={bottomItems} settings={settings} />
                </div>
              </div>
              <section className="flex flex-col gap-2">
                <h2 className="font-heading text-lg font-medium">
                  Dedicated pages
                </h2>
                <div className="bg-card overflow-clip rounded-xl border">
                  <FixedFeatureGroup
                    page
                    items={pageItems}
                    settings={settings}
                  />
                </div>
              </section>
            </div>
          )}
        </CompactReorderRoot>
        <div
          data-home-order-status
          className="pointer-events-none fixed inset-x-0 bottom-4 z-10 flex justify-center px-3">
          <div
            className={cn(
              'bg-popover pointer-events-auto flex max-w-full flex-wrap items-center gap-3 rounded-xl text-sm',
              message && 'border px-3 py-2 shadow-md',
              failed && 'text-destructive',
            )}>
            <span role="status">{message}</span>
            {undo && (
              <Button variant="secondary" size="sm" onClick={undo}>
                <Undo2 data-icon="inline-start" />
                Undo
              </Button>
            )}
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
