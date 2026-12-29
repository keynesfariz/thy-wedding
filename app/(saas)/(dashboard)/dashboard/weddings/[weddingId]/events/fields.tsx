import { useId } from 'react';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RequiredLabel } from './event-fields';

export function Text({
  label,
  defaultValue,
  required,
  ...props
}: React.ComponentProps<typeof Input> & { label: string }) {
  const id = useId();
  return (
    <Field data-disabled={props.disabled || undefined}>
      <RequiredLabel htmlFor={id} label={label} required={required} />
      <Input
        id={id}
        required={required}
        defaultValue={defaultValue ?? undefined}
        {...props}
      />
    </Field>
  );
}
