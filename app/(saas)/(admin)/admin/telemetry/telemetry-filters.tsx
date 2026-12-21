'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  buildTelemetryHref,
  hasActiveTelemetryFilters,
  type TelemetryDesignOption,
  type TelemetryFilters,
} from '@/lib/admin/telemetry';

export function TelemetryFilterBar({
  filters,
  designs = [],
}: {
  filters: TelemetryFilters;
  designs?: TelemetryDesignOption[];
}) {
  const router = useRouter();

  function update(patch: Partial<TelemetryFilters>) {
    router.push(
      buildTelemetryHref({
        ...filters,
        ...patch,
        page: 1,
      }),
    );
  }

  const hasActiveFilters = hasActiveTelemetryFilters(filters);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <NativeSelect
        aria-label="Filter by date range"
        size="sm"
        value={filters.range}
        onChange={(event) =>
          update({ range: event.target.value as TelemetryFilters['range'] })
        }>
        <NativeSelectOption value="7d">Last 7 days</NativeSelectOption>
        <NativeSelectOption value="30d">Last 30 days</NativeSelectOption>
        <NativeSelectOption value="90d">Last 90 days</NativeSelectOption>
        <NativeSelectOption value="all">All time</NativeSelectOption>
      </NativeSelect>

      <NativeSelect
        aria-label="Filter by run status"
        size="sm"
        value={filters.status}
        onChange={(event) =>
          update({ status: event.target.value as TelemetryFilters['status'] })
        }>
        <NativeSelectOption value="all">All statuses</NativeSelectOption>
        <NativeSelectOption value="succeeded">Succeeded</NativeSelectOption>
        <NativeSelectOption value="failed">Failed</NativeSelectOption>
        <NativeSelectOption value="running">Running</NativeSelectOption>
      </NativeSelect>

      <NativeSelect
        aria-label="Filter by telemetry flag"
        size="sm"
        value={filters.flag}
        onChange={(event) =>
          update({ flag: event.target.value as TelemetryFilters['flag'] })
        }>
        <NativeSelectOption value="all">All flags</NativeSelectOption>
        <NativeSelectOption value="fallback">
          Fallback triggered
        </NativeSelectOption>
        <NativeSelectOption value="repair">
          Auto-repair triggered
        </NativeSelectOption>
        <NativeSelectOption value="refunded">
          Refunded / Stale timeout
        </NativeSelectOption>
      </NativeSelect>

      <NativeSelect
        aria-label="Filter by design"
        size="sm"
        value={filters.designId}
        onChange={(event) => update({ designId: event.target.value })}>
        <NativeSelectOption value="all">All designs</NativeSelectOption>
        {designs.map((design) => (
          <NativeSelectOption key={design.id} value={design.id}>
            {design.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>

      {hasActiveFilters && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() =>
            router.push(
              buildTelemetryHref({
                status: 'all',
                flag: 'all',
                range: '30d',
                designId: 'all',
                page: 1,
              }),
            )
          }>
          Reset filters
        </Button>
      )}
    </div>
  );
}
