'use client';

import { useId, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LucideIcon } from '@/components/lucide-icon';
import {
  formatLucideIconName,
  LUCIDE_ICON_NAMES,
  type LucideIconName,
} from '@/lib/events/icons';

const PAGE_SIZE = 30;

function normalizeQuery(search: string) {
  return search.replace(/[^a-z0-9]/gi, '').toLowerCase();
}

function IconGrid({
  names,
  value,
  disabled,
  onSelect,
}: {
  names: LucideIconName[];
  value: string;
  disabled?: boolean;
  onSelect: (name: string) => void;
}) {
  if (names.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Try another name or clear the search.
      </p>
    );
  }
  return (
    <div className="grid grid-cols-6 gap-1">
      {names.map((name) => {
        const label = formatLucideIconName(name);
        const selected = name === value;
        return (
          <Button
            key={name}
            type="button"
            size="icon"
            variant={selected ? 'default' : 'ghost'}
            className="w-full min-w-0"
            disabled={disabled}
            title={label}
            aria-label={label}
            aria-pressed={selected}
            onClick={() => onSelect(name)}>
            <LucideIcon name={name} />
          </Button>
        );
      })}
    </div>
  );
}

export function LucideIconPicker({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (name: string) => void;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const id = useId();

  const matches = useMemo(() => {
    const key = normalizeQuery(search);
    if (!key) return LUCIDE_ICON_NAMES;
    return LUCIDE_ICON_NAMES.filter((name) => name.toLowerCase().includes(key));
  }, [search]);

  const pages = Math.ceil(matches.length / PAGE_SIZE);
  const visible = matches.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const selectedLabel = value ? formatLucideIconName(value) : '';

  return (
    <Field className="gap-3" data-disabled={disabled || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>Lucide icon</FieldLabel>
        {value && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="max-w-full"
            disabled={disabled}
            aria-label={'Clear ' + selectedLabel}
            onClick={() => onChange('')}>
            <LucideIcon name={value} />
            <span className="truncate">{selectedLabel}</span>
            <X data-icon="inline-end" />
          </Button>
        )}
      </div>
      <Input
        id={id}
        type="search"
        value={search}
        disabled={disabled}
        placeholder="Search icons…"
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(0);
        }}
      />
      <div className="flex items-center justify-between gap-1">
        <span className="text-muted-foreground text-xs" role="status">
          {matches.length.toLocaleString('en')} icons
        </span>
        {pages > 1 && (
          <div className="flex items-center gap-2 text-xs tabular-nums">
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label="Previous icons"
              disabled={disabled || page === 0}
              onClick={() => setPage(page - 1)}>
              <ChevronLeft />
            </Button>
            {page + 1} / {pages}
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label="Next icons"
              disabled={disabled || page + 1 >= pages}
              onClick={() => setPage(page + 1)}>
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
      <IconGrid
        names={visible}
        value={value}
        disabled={disabled}
        onSelect={onChange}
      />
    </Field>
  );
}
