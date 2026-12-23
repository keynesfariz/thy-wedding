import { useId } from 'react';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Button } from '@/components/ui/button';
type Props = {
  label: string;
  value: string;
  change: (value: string) => void;
  type?: string;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  error?: string;
};
export function InputLabel({
  id,
  label,
  required,
}: {
  id: string;
  label: string;
  required?: boolean;
}) {
  return (
    <FieldLabel htmlFor={id} className="gap-1">
      {label}
      {required && (
        <span aria-hidden="true" className="text-destructive">
          *
        </span>
      )}
    </FieldLabel>
  );
}
export function Control({
  label,
  value,
  change,
  type = 'text',
  required,
  options,
  placeholder,
  error,
}: Props) {
  const id = useId();
  const props = {
    id,
    value,
    required,
    placeholder,
    'aria-invalid': !!error,
    'aria-describedby': error ? id + '-error' : undefined,
    onChange: (e: { target: { value: string } }) => change(e.target.value),
  };
  return (
    <Field className="min-w-0 gap-1.5" data-invalid={!!error}>
      <InputLabel id={id} label={label} required={required} />
      {options ? (
        <NativeSelect {...props}>
          {options.map((o) => (
            <NativeSelectOption key={o} value={o}>
              {o || placeholder}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      ) : type === 'textarea' ? (
        <Textarea {...props} />
      ) : (
        <Input {...props} type={type} />
      )}
      {error && (
        <span
          className="text-destructive text-sm"
          id={id + '-error'}
          role="alert">
          {error}
        </span>
      )}
    </Field>
  );
}
export function Commit({
  scope,
  save,
  disabled,
  action,
}: {
  scope: string;
  save: () => void;
  disabled: boolean;
  action: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
      <span className="min-w-36 flex-1 text-sm font-medium">{scope}</span>
      <Button onClick={save} disabled={disabled}>
        {action}
      </Button>
    </div>
  );
}
export function focusOn(selector: string) {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(selector);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'nearest' });
  });
}
