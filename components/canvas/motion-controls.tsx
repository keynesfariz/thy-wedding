import { Radio, RadioGroup } from '@ui-sdk/react/radio';
import { Flame, Layers, Sparkles, Wind } from 'lucide-react';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  motionTiming,
  defaultMotionDuration,
  type ThemeConfig,
} from '@/lib/designs/theme-config';

const presets = [
  ['subtle', 'Subtle', Wind],
  ['editorial', 'Editorial', Layers],
  ['expressive', 'Expressive', Sparkles],
  ['dramatic', 'Dramatic', Flame],
] as const;

export function MotionControls({
  theme,
  onChange,
}: {
  theme: ThemeConfig;
  onChange: (motion: ThemeConfig['motion'], duration: number) => void;
}) {
  const duration = motionTiming(theme);
  return (
    <>
      <RadioGroup
        aria-label="Motion preset"
        className="grid grid-cols-2 gap-2"
        value={theme.motion === 'none' ? null : theme.motion}
        onValueChange={(next) => {
          const preset = presets.find(([value]) => value === next);
          if (preset)
            onChange(preset[0], theme.motionDuration ?? defaultMotionDuration);
        }}>
        {presets.map(([value, label, Icon]) => (
          <Radio
            key={value}
            value={value}
            className="hover:bg-muted aria-checked:border-primary aria-checked:bg-secondary focus-visible:ring-ring flex items-center justify-center gap-1.5 rounded-lg border p-3 text-sm focus-visible:ring-2">
            <Icon aria-hidden size={16} />
            {label}
          </Radio>
        ))}
      </RadioGroup>
      <Field>
        <FieldLabel htmlFor="motion-duration">
          Animation duration{' '}
          <span aria-hidden className="ml-auto tabular-nums">
            {(duration / 1000).toFixed(2)}s
          </span>
        </FieldLabel>
        <Input
          id="motion-duration"
          type="range"
          min={200}
          max={800}
          step={50}
          value={String(duration)}
          aria-valuetext={duration + ' milliseconds'}
          className="accent-primary h-5 px-0"
          onChange={(event) =>
            onChange(
              theme.motion === 'none' ? 'subtle' : theme.motion,
              Number(event.target.value),
            )
          }
        />
        <div className="text-muted-foreground flex justify-between text-xs">
          <span>Fast</span>
          <span>Slow</span>
        </div>
      </Field>
    </>
  );
}
