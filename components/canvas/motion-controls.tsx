'use client';

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { MOTION_VARIANTS, type ThemeConfig } from '@/lib/designs/theme-config';

type MotionPreset = ThemeConfig['motion'];

const MOTION_OPTIONS: Record<
  MotionPreset,
  { label: string; description: string }
> = {
  none: {
    label: 'None',
    description: 'Completely still across pages and sections.',
  },
  subtle: {
    label: 'Subtle',
    description: 'Soft fades and gentle lifts with restrained timing.',
  },
  editorial: {
    label: 'Editorial',
    description: 'Measured entrances and smooth page transitions.',
  },
  expressive: {
    label: 'Expressive',
    description: 'Pronounced glides, scale settles, and shared morphs.',
  },
};

export function MotionControls({
  value,
  onChange,
}: {
  value: MotionPreset;
  onChange: (motion: MotionPreset) => void;
}) {
  return (
    <FieldSet className="@container gap-3">
      <FieldLegend variant="label" className="mb-0">
        Motion preset
      </FieldLegend>
      <RadioGroup
        aria-label="Motion preset"
        className="grid grid-cols-1 gap-2 @[380px]:grid-cols-2"
        value={value}
        onValueChange={(next) => {
          if (MOTION_VARIANTS.includes(next as MotionPreset)) {
            onChange(next as MotionPreset);
          }
        }}>
        {MOTION_VARIANTS.map((preset) => {
          const id = `tw-motion-${preset}`;
          const option = MOTION_OPTIONS[preset];
          return (
            <FieldLabel key={preset} htmlFor={id}>
              <Field orientation="horizontal" className="p-3">
                <RadioGroupItem id={id} value={preset} />
                <FieldContent>
                  <FieldTitle>{option.label}</FieldTitle>
                  <FieldDescription className="text-xs">
                    {option.description}
                  </FieldDescription>
                </FieldContent>
              </Field>
            </FieldLabel>
          );
        })}
      </RadioGroup>
    </FieldSet>
  );
}
