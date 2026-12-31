import { useId, type ReactNode } from 'react';
import { Radio, RadioGroup } from '@ui-sdk/react/radio';
import { FieldLegend, FieldSet } from '@/components/ui/field';
import {
  CARD_VARIANTS,
  HEADER_VARIANTS,
  HERO_VARIANTS,
  MOTIF_VARIANTS,
  NAV_VARIANTS,
  type ThemeConfig,
} from '@/lib/designs/theme-config';

type Option<V extends string> = {
  value: V;
  label: string;
  preview: ReactNode;
};

const HERO_PREVIEWS: Record<
  ThemeConfig['hero'],
  Option<ThemeConfig['hero']>
> = {
  split: {
    value: 'split',
    label: 'Split',
    preview: (
      <>
        <rect
          x="6"
          y="12"
          width="22"
          height="3.5"
          rx="1.5"
          className="fill-current opacity-80"
        />
        <rect
          x="6"
          y="19"
          width="16"
          height="2.5"
          rx="1"
          className="fill-current opacity-40"
        />
        <rect
          x="6"
          y="24"
          width="12"
          height="2.5"
          rx="1"
          className="fill-current opacity-30"
        />
        <rect
          x="34"
          y="7"
          width="24"
          height="26"
          rx="3"
          className="fill-current stroke-current opacity-15"
          strokeWidth="1.2"
        />
      </>
    ),
  },
  'full-bleed': {
    value: 'full-bleed',
    label: 'Full Bleed',
    preview: (
      <>
        <rect
          x="4"
          y="5"
          width="56"
          height="30"
          rx="3"
          className="fill-current stroke-current opacity-20"
          strokeWidth="1.2"
        />
        <rect
          x="18"
          y="22"
          width="28"
          height="3.5"
          rx="1.5"
          className="fill-current opacity-85"
        />
        <rect
          x="23"
          y="28"
          width="18"
          height="2"
          rx="1"
          className="fill-current opacity-50"
        />
      </>
    ),
  },
  'centered-frame': {
    value: 'centered-frame',
    label: 'Centered Frame',
    preview: (
      <>
        <rect
          x="20"
          y="5"
          width="24"
          height="3"
          rx="1.5"
          className="fill-current opacity-80"
        />
        <rect
          x="24"
          y="10"
          width="16"
          height="2"
          rx="1"
          className="fill-current opacity-40"
        />
        <rect
          x="17"
          y="15"
          width="30"
          height="20"
          rx="2.5"
          className="fill-none stroke-current opacity-70"
          strokeWidth="1.2"
        />
        <rect
          x="20"
          y="18"
          width="24"
          height="14"
          rx="1.5"
          className="fill-current opacity-15"
        />
      </>
    ),
  },
  'editorial-arch': {
    value: 'editorial-arch',
    label: 'Editorial Arch',
    preview: (
      <>
        <rect
          x="6"
          y="13"
          width="20"
          height="3.5"
          rx="1.5"
          className="fill-current opacity-80"
        />
        <rect
          x="6"
          y="20"
          width="14"
          height="2.5"
          rx="1"
          className="fill-current opacity-40"
        />
        <path
          d="M36 33V19a11 11 0 0 1 22 0v14z"
          className="fill-current stroke-current opacity-15"
          strokeWidth="1.2"
        />
      </>
    ),
  },
};

const HEADER_PREVIEWS: Record<
  ThemeConfig['header'],
  Option<ThemeConfig['header']>
> = {
  centered: {
    value: 'centered',
    label: 'Centered',
    preview: (
      <>
        <rect
          x="18"
          y="13"
          width="28"
          height="3.5"
          rx="1.5"
          className="fill-current opacity-80"
        />
        <rect
          x="23"
          y="19"
          width="18"
          height="2"
          rx="1"
          className="fill-current opacity-40"
        />
        <line
          x1="26"
          y1="25"
          x2="38"
          y2="25"
          className="stroke-current opacity-70"
          strokeWidth="1.4"
        />
      </>
    ),
  },
  'editorial-left': {
    value: 'editorial-left',
    label: 'Editorial Left',
    preview: (
      <>
        <rect
          x="8"
          y="13"
          width="30"
          height="3.5"
          rx="1.5"
          className="fill-current opacity-80"
        />
        <rect
          x="8"
          y="19"
          width="20"
          height="2"
          rx="1"
          className="fill-current opacity-40"
        />
        <line
          x1="8"
          y1="25"
          x2="20"
          y2="25"
          className="stroke-current opacity-70"
          strokeWidth="1.4"
        />
      </>
    ),
  },
  'minimal-rule': {
    value: 'minimal-rule',
    label: 'Minimal Rule',
    preview: (
      <>
        <rect
          x="8"
          y="14"
          width="26"
          height="3.5"
          rx="1.5"
          className="fill-current opacity-80"
        />
        <line
          x1="8"
          y1="24"
          x2="56"
          y2="24"
          className="stroke-current opacity-50"
          strokeWidth="1.2"
        />
      </>
    ),
  },
};

const CARD_PREVIEWS: Record<
  ThemeConfig['cards'],
  Option<ThemeConfig['cards']>
> = {
  elevated: {
    value: 'elevated',
    label: 'Elevated',
    preview: (
      <>
        <rect
          x="13"
          y="10"
          width="40"
          height="22"
          rx="3"
          className="fill-current opacity-15"
        />
        <rect
          x="11"
          y="8"
          width="40"
          height="22"
          rx="3"
          className="fill-background stroke-current opacity-70"
          strokeWidth="1"
        />
        <rect
          x="16"
          y="14"
          width="18"
          height="2.5"
          rx="1"
          className="fill-current opacity-70"
        />
        <rect
          x="16"
          y="20"
          width="26"
          height="2"
          rx="1"
          className="fill-current opacity-35"
        />
      </>
    ),
  },
  hairline: {
    value: 'hairline',
    label: 'Hairline',
    preview: (
      <>
        <rect
          x="11"
          y="9"
          width="42"
          height="22"
          rx="3"
          className="fill-none stroke-current opacity-75"
          strokeWidth="1"
        />
        <rect
          x="16"
          y="15"
          width="18"
          height="2.5"
          rx="1"
          className="fill-current opacity-70"
        />
        <rect
          x="16"
          y="21"
          width="26"
          height="2"
          rx="1"
          className="fill-current opacity-35"
        />
      </>
    ),
  },
  tinted: {
    value: 'tinted',
    label: 'Tinted',
    preview: (
      <>
        <rect
          x="11"
          y="9"
          width="42"
          height="22"
          rx="3"
          className="fill-current stroke-current opacity-15"
          strokeWidth="1"
        />
        <rect
          x="16"
          y="15"
          width="18"
          height="2.5"
          rx="1"
          className="fill-current opacity-80"
        />
        <rect
          x="16"
          y="21"
          width="26"
          height="2"
          rx="1"
          className="fill-current opacity-45"
        />
      </>
    ),
  },
  framed: {
    value: 'framed',
    label: 'Framed',
    preview: (
      <>
        <rect
          x="10"
          y="8"
          width="44"
          height="24"
          rx="2.5"
          className="fill-none stroke-current opacity-80"
          strokeWidth="1.2"
        />
        <rect
          x="13"
          y="11"
          width="38"
          height="18"
          rx="1.5"
          className="fill-none stroke-current opacity-40"
          strokeWidth="0.9"
        />
        <rect
          x="17"
          y="16"
          width="18"
          height="2.5"
          rx="1"
          className="fill-current opacity-75"
        />
        <rect
          x="17"
          y="21"
          width="24"
          height="2"
          rx="1"
          className="fill-current opacity-35"
        />
      </>
    ),
  },
};

const NAV_PREVIEWS: Record<ThemeConfig['nav'], Option<ThemeConfig['nav']>> = {
  bar: {
    value: 'bar',
    label: 'Bar',
    preview: (
      <>
        <rect
          x="4"
          y="7"
          width="56"
          height="9"
          className="fill-current stroke-current opacity-15"
          strokeWidth="1"
        />
        <rect
          x="8"
          y="10.5"
          width="10"
          height="2"
          rx="1"
          className="fill-current opacity-80"
        />
        <rect
          x="36"
          y="10.5"
          width="5"
          height="2"
          rx="1"
          className="fill-current opacity-50"
        />
        <rect
          x="44"
          y="10.5"
          width="5"
          height="2"
          rx="1"
          className="fill-current opacity-50"
        />
        <rect
          x="52"
          y="10.5"
          width="5"
          height="2"
          rx="1"
          className="fill-current opacity-50"
        />
      </>
    ),
  },
  'floating-pill': {
    value: 'floating-pill',
    label: 'Floating Pill',
    preview: (
      <>
        <rect
          x="8"
          y="9"
          width="48"
          height="10"
          rx="5"
          className="fill-current stroke-current opacity-15"
          strokeWidth="1.1"
        />
        <rect
          x="13"
          y="13"
          width="9"
          height="2"
          rx="1"
          className="fill-current opacity-80"
        />
        <rect
          x="34"
          y="13"
          width="5"
          height="2"
          rx="1"
          className="fill-current opacity-50"
        />
        <rect
          x="41"
          y="13"
          width="5"
          height="2"
          rx="1"
          className="fill-current opacity-50"
        />
        <rect
          x="48"
          y="13"
          width="4"
          height="2"
          rx="1"
          className="fill-current opacity-50"
        />
      </>
    ),
  },
  'minimal-transparent': {
    value: 'minimal-transparent',
    label: 'Minimal',
    preview: (
      <>
        <rect
          x="8"
          y="10"
          width="10"
          height="2"
          rx="1"
          className="fill-current opacity-80"
        />
        <rect
          x="40"
          y="10"
          width="6"
          height="2"
          rx="1"
          className="fill-current opacity-45"
        />
        <rect
          x="49"
          y="10"
          width="6"
          height="2"
          rx="1"
          className="fill-current opacity-45"
        />
        <line
          x1="4"
          y1="17"
          x2="60"
          y2="17"
          className="stroke-current opacity-35"
          strokeWidth="1"
        />
      </>
    ),
  },
};

const MOTIF_PREVIEWS: Record<
  ThemeConfig['motif'],
  Option<ThemeConfig['motif']>
> = {
  none: {
    value: 'none',
    label: 'None',
    preview: (
      <line
        x1="16"
        y1="20"
        x2="48"
        y2="20"
        className="stroke-current opacity-35"
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />
    ),
  },
  'double-rule': {
    value: 'double-rule',
    label: 'Double Rule',
    preview: (
      <>
        <line
          x1="12"
          y1="17"
          x2="52"
          y2="17"
          className="stroke-current opacity-80"
          strokeWidth="1.3"
        />
        <line
          x1="12"
          y1="23"
          x2="52"
          y2="23"
          className="stroke-current opacity-80"
          strokeWidth="1.3"
        />
      </>
    ),
  },
  'arch-frame': {
    value: 'arch-frame',
    label: 'Arch Frame',
    preview: (
      <path
        d="M21 33V19a11 11 0 0 1 22 0v14z"
        className="fill-current stroke-current opacity-10"
        strokeWidth="1.4"
      />
    ),
  },
  'corner-ornament': {
    value: 'corner-ornament',
    label: 'Corner Ornament',
    preview: (
      <>
        <path
          d="M12 16V10h6M52 16V10h-6M12 24v6h6M52 24v6h-6"
          className="fill-none stroke-current opacity-80"
          strokeWidth="1.6"
        />
        <rect
          x="22"
          y="18.5"
          width="20"
          height="3"
          rx="1"
          className="fill-current opacity-30"
        />
      </>
    ),
  },
  'batik-border': {
    value: 'batik-border',
    label: 'Batik Border',
    preview: (
      <>
        <path
          d="M10 20l6-6 6 6-6 6zM22 20l6-6 6 6-6 6zM34 20l6-6 6 6-6 6zM46 20l4-4 4 4-4 4z"
          className="fill-current stroke-current opacity-20"
          strokeWidth="1.2"
        />
      </>
    ),
  },
  'botanical-line': {
    value: 'botanical-line',
    label: 'Botanical Line',
    preview: (
      <>
        <line
          x1="10"
          y1="20"
          x2="54"
          y2="20"
          className="stroke-current opacity-60"
          strokeWidth="1.2"
        />
        <path
          d="M32 14l6 6-6 6-6-6z"
          className="fill-background stroke-current opacity-90"
          strokeWidth="1.4"
        />
      </>
    ),
  },
};

function ThumbnailRadioGroup<V extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: V;
  options: readonly Option<V>[];
  onChange: (next: V) => void;
}) {
  const legendId = useId();
  return (
    <FieldSet className="gap-2">
      <FieldLegend id={legendId} variant="label" className="mb-0 text-xs">
        {legend}
      </FieldLegend>
      <RadioGroup
        data-drawer-no-drag
        aria-labelledby={legendId}
        value={value}
        onValueChange={(next) => {
          if (next) onChange(next as V);
        }}
        className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <Radio
            key={option.value}
            value={option.value}
            onClick={option.value === value ? () => onChange(value) : undefined}
            className="bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:ring-ring data-checked:border-primary data-checked:bg-primary/5 data-checked:text-foreground data-checked:ring-primary flex flex-col items-center gap-1.5 rounded-md border p-2 text-center text-xs font-medium outline-none focus-visible:ring-2 data-checked:ring-1">
            <svg
              aria-hidden="true"
              viewBox="0 0 64 40"
              className="pointer-events-none h-9 w-full shrink-0">
              {option.preview}
            </svg>
            <span className="leading-tight">{option.label}</span>
          </Radio>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}

const heroOptions = HERO_VARIANTS.map((v) => HERO_PREVIEWS[v]);
const headerOptions = HEADER_VARIANTS.map((v) => HEADER_PREVIEWS[v]);
const cardOptions = CARD_VARIANTS.map((v) => CARD_PREVIEWS[v]);
const navOptions = NAV_VARIANTS.map((v) => NAV_PREVIEWS[v]);
const motifOptions = MOTIF_VARIANTS.map((v) => MOTIF_PREVIEWS[v]);

export function LayoutControls({
  theme,
  onChange,
}: {
  theme: ThemeConfig;
  onChange: <K extends keyof ThemeConfig>(
    axis: K,
    value: ThemeConfig[K],
  ) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <ThumbnailRadioGroup
        legend="Hero"
        value={theme.hero}
        options={heroOptions}
        onChange={(next) => onChange('hero', next)}
      />
      <ThumbnailRadioGroup
        legend="Header"
        value={theme.header}
        options={headerOptions}
        onChange={(next) => onChange('header', next)}
      />
      <ThumbnailRadioGroup
        legend="Cards"
        value={theme.cards}
        options={cardOptions}
        onChange={(next) => onChange('cards', next)}
      />
      <ThumbnailRadioGroup
        legend="Navigation"
        value={theme.nav}
        options={navOptions}
        onChange={(next) => onChange('nav', next)}
      />
    </div>
  );
}

export function DecorationControls({
  theme,
  onChange,
}: {
  theme: ThemeConfig;
  onChange: <K extends keyof ThemeConfig>(
    axis: K,
    value: ThemeConfig[K],
  ) => void;
}) {
  return (
    <ThumbnailRadioGroup
      legend="Motif"
      value={theme.motif}
      options={motifOptions}
      onChange={(next) => onChange('motif', next)}
    />
  );
}
