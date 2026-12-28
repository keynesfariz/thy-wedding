import { useId } from 'react';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

export function Text({
  label,
  defaultValue,
  required,
  ...props
}: React.ComponentProps<typeof Input> & { label: string }) {
  const id = useId();
  return (
    <Field data-disabled={props.disabled || undefined}>
      <FieldLabel htmlFor={id} className="gap-1">
        {label}
        {required && (
          <span aria-hidden="true" className="text-destructive">
            *
          </span>
        )}
      </FieldLabel>
      <Input
        id={id}
        required={required}
        defaultValue={defaultValue ?? undefined}
        {...props}
      />
    </Field>
  );
}
