'use client';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import {
  FieldGroup,
  Field,
  FieldLabel,
  FieldDescription,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { saveName } from './save';
export function Name({ name }: { name: string }) {
  const [, action, pending] = useActionState(
    async (previous: string, form: FormData) => {
      const message = await saveName(previous, form);
      toast(message);
      return message;
    },
    '',
  );
  return (
    <form action={action}>
      <FieldGroup className="max-w-lg items-start gap-4">
        <Field>
          <FieldLabel htmlFor="display-name">Your Name</FieldLabel>
          <Input
            id="display-name"
            aria-describedby="name-description"
            autoComplete="name"
            name="name"
            defaultValue={name}
            required
            maxLength={80}
          />
          <FieldDescription id="name-description">
            Shown to collaborators and as your creator credit in the Shared
            Gallery
          </FieldDescription>
        </Field>
        <Button type="submit" disabled={pending}>
          Save name
        </Button>
      </FieldGroup>
    </form>
  );
}
