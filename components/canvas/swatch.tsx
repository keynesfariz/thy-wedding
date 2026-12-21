import { useId } from 'react';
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
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible';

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
  return (
    <Field className="min-w-0 gap-1">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <ColorPicker
        aria-label={label + ' color'}
        value={value}
        onValueChange={change}>
        <Collapsible>
          <div className="flex items-center gap-2">
            <CollapsibleTrigger
              aria-label={'Pick ' + label}
              className="shrink-0 rounded-full">
              <ColorPickerSwatch className="block size-8 rounded-full border bg-(--color-picker-color)" />
            </CollapsibleTrigger>
            <ColorPickerInput
              id={id}
              aria-label={label}
              className="h-9 w-full min-w-0 border-b font-mono text-sm"
            />
          </div>
          <CollapsibleContent className="flex flex-col gap-3 px-2 py-4">
            <ColorPickerArea className="relative h-24 bg-(image:--color-area-background)">
              <ColorPickerAreaThumb className={thumb} />
            </ColorPickerArea>
            <ColorPickerSlider
              channel="hue"
              className="relative h-4 bg-(image:--color-slider-background)">
              <ColorPickerSliderThumb className={thumb} />
            </ColorPickerSlider>
          </CollapsibleContent>
        </Collapsible>
      </ColorPicker>
    </Field>
  );
}
