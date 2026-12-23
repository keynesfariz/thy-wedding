import { useId, useState } from 'react';
import { icons, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

type Name = keyof typeof icons;
const catalog = Object.keys(icons) as Name[];
const pageSize = 30;
function readable(name: string) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}
export function SymbolPreview({ name }: { name: string }) {
  const Icon = icons[name as Name];
  return Icon ? <Icon aria-hidden className="size-5 shrink-0" /> : null;
}
export function IconField({
  value,
  change,
}: {
  value: string;
  change: (name: string) => void;
}) {
  const [search, set] = useState('');
  const [page, go] = useState(0);
  const id = useId();
  const key = search.replace(/[^a-z0-9]/gi, '').toLowerCase();
  const matches = catalog.filter((name) => name.toLowerCase().includes(key));
  const pages = Math.ceil(matches.length / pageSize);
  return (
    <Field className="gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>Lucide icon</FieldLabel>
        {value && (
          <Button
            variant="secondary"
            className="max-w-full"
            size="sm"
            aria-label={'Clear ' + readable(value)}
            onClick={() => change('')}>
            <SymbolPreview name={value} />
            <span className="truncate">{readable(value)}</span>
            <X data-icon="inline-end" />
          </Button>
        )}
      </div>
      <Input
        id={id}
        type="search"
        value={search}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
        onChange={(e) => {
          set(e.target.value);
          go(0);
        }}
        placeholder="Search icons…"
      />
      <div className="flex items-center justify-between gap-1">
        <span className="text-foreground/70 text-xs" role="status">
          {matches.length.toLocaleString('en')} icons
        </span>
        {pages > 1 && (
          <div className="flex items-center gap-2 text-xs tabular-nums">
            <Button
              size="icon-sm"
              variant="outline"
              aria-label="Previous icons"
              disabled={!page}
              onClick={() => go(page - 1)}>
              <ChevronLeft />
            </Button>
            {page + 1} / {pages}
            <Button
              size="icon-sm"
              variant="outline"
              aria-label="Next icons"
              disabled={page + 1 >= pages}
              onClick={() => go(page + 1)}>
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
      {matches.length ? (
        <div className="grid grid-cols-6 gap-1">
          {matches.slice(page * pageSize, (page + 1) * pageSize).map((name) => (
            <Button
              className="w-full min-w-0"
              key={name}
              size="icon"
              variant={name === value ? 'default' : 'ghost'}
              onClick={() => change(name)}
              title={readable(name)}
              aria-label={readable(name)}
              aria-pressed={name === value}>
              <SymbolPreview name={name} />
            </Button>
          ))}
        </div>
      ) : (
        <p className="text-foreground/70 text-sm">
          Try another name or clear the search.
        </p>
      )}
    </Field>
  );
}
