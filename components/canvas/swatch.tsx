import { useId, useLayoutEffect, useState } from 'react';
import {
  ColorPicker,
  ColorPickerSwatch,
  ColorPickerInput,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerSlider,
  ColorPickerSliderThumb,
} from '@ui-sdk/react/color-picker';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/components/ui/popover';

const thumb =
  'size-4 -translate-1/2 rounded-full border-2 border-background bg-(--color-picker-color) shadow-sm ring-1 ring-foreground focus-visible:ring-4';
export function Swatch({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (next: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);
  return (
    <Field className="min-w-0 gap-1">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <ColorPicker
        aria-label={label + ' color'}
        value={value}
        onValueChange={change}>
        <Popover open={open} onOpenChange={setOpen}>
          <div className="flex items-center gap-2">
            <PopoverTrigger
              aria-label={'Pick ' + label}
              className="shrink-0 rounded-full">
              <ColorPickerSwatch className="block size-8 rounded-full border bg-(--color-picker-color)" />
            </PopoverTrigger>
            <ColorPickerInput
              id={id}
              aria-label={label}
              className="h-9 w-full min-w-0 border-b font-mono text-sm"
            />
          </div>
          <PopoverContent
            aria-label={label}
            side="bottom"
            className="flex w-52 flex-col gap-3 p-4">
            <ColorPickerArea className="relative h-24 bg-(image:--color-area-background)">
              <ColorPickerAreaThumb className={thumb} />
            </ColorPickerArea>
            <ColorPickerSlider
              channel="hue"
              className="relative h-4 bg-(image:--color-slider-background)">
              <ColorPickerSliderThumb className={thumb} />
            </ColorPickerSlider>
          </PopoverContent>
        </Popover>
      </ColorPicker>
    </Field>
  );
}
