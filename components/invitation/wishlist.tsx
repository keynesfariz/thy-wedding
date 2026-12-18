'use client';
import { useHydrated } from './overlays';
import { Button } from '@ui-sdk/react/button';
import { Fragment, useState, type ReactNode } from 'react';
type Item = { id: string; category: string };
export function filterWishlist<T extends Item>(
  items: T[],
  category: string | null,
) {
  return category === null
    ? items
    : items.filter((item) => item.category === category);
}
export function Wishlist({
  items,
  all,
}: {
  items: (Item & { card: ReactNode })[];
  all: string;
}) {
  const hydrated = useHydrated();
  const [category, setCategory] = useState<string | null>(null);
  const options = [null, ...new Set(items.map((item) => item.category))];
  return (
    <>
      <div className="tw-wishlist-filters">
        {options.map((option) => (
          <Button
            disabled={!hydrated}
            type="button"
            key={option ?? ''}
            className="tw-filter-tab"
            data-active={category === option}
            aria-pressed={category === option}
            onClick={() => setCategory(option)}>
            {option ?? all}
          </Button>
        ))}
      </div>
      <div className="tw-wishlist-grid">
        {filterWishlist(items, category).map((item) => (
          <Fragment key={item.id}>{item.card}</Fragment>
        ))}
      </div>
    </>
  );
}
