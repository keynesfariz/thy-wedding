'use client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field';
import {
  Dialog,
  DialogTrigger,
  DialogHeader,
  DialogTitle,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

import { useActionState, useState } from 'react';
import { changeTeam } from './actions';

type Props = {
  id: string;
  owner: boolean;
  members: { id: string; name: string; editor: boolean }[];
  invites: {
    id: string;
    email: string;
    created_at: string;
    expires_at: string;
  }[];
};
export function Team({ id, owner, members, invites }: Props) {
  const [state, submit, busy] = useActionState(changeTeam.bind(null, id), {});
  const disabled = !owner || busy;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Collaborators</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-5 wrap-anywhere">
        {!owner && <p>Owner only · Invites, removal and ownership transfer</p>}
        {members.map((m) => (
          <form
            className="flex flex-wrap items-center gap-3"
            action={submit}
            key={m.id}>
            {m.name}
            <Badge variant="secondary">
              {m.editor ? 'Collaborator' : 'Owner'}
            </Badge>
            {m.editor && (
              <>
                <input type="hidden" name="target" value={m.id} />
                <Button
                  type="submit"
                  variant="outline"
                  disabled={disabled}
                  aria-label={`Remove Collaborator ${m.name}`}
                  name="action"
                  value="remove">
                  Remove Collaborator
                </Button>
              </>
            )}
          </form>
        ))}
        <form action={submit}>
          <FieldGroup className="flex-row flex-wrap items-end gap-3">
            <Field data-disabled={disabled} className="min-w-48 flex-1">
              <FieldLabel htmlFor="editor-email">Collaborator email</FieldLabel>
              <Input
                id="editor-email"
                type="email"
                name="email"
                placeholder="name@example.com"
                required
                disabled={disabled}
              />
            </Field>
            <Button
              type="submit"
              name="action"
              value="invite"
              disabled={disabled}>
              Invite Collaborator
            </Button>
          </FieldGroup>
        </form>
        <InviteResult key={state.link} {...state} />
        <h2 className="font-semibold">Pending invites</h2>
        {invites.map((i) => (
          <form
            className="flex flex-wrap items-center gap-3"
            action={submit}
            key={i.id}>
            {i.email} · Invited {new Date(i.created_at).toUTCString()} · Expires{' '}
            {new Date(i.expires_at).toUTCString()}
            <input type="hidden" name="target" value={i.id} />
            <Button
              type="submit"
              variant="outline"
              disabled={disabled}
              aria-label={`Revoke invite for ${i.email}`}
              name="action"
              value="revoke">
              Revoke
            </Button>
          </form>
        ))}
        <RoleChange
          owner={owner}
          members={members}
          submit={submit}
          busy={busy}
        />
      </CardContent>
    </Card>
  );
}
function InviteResult({ message, link }: { message?: string; link?: string }) {
  const [label, setLabel] = useState('Copy link');
  if (message)
    return (
      <Alert>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    );
  if (!link) return null;
  const url = window.location.origin + link;
  return (
    <div>
      <p>Copy this link now. It won’t be shown again.</p>
      <Input
        aria-label="Invite link"
        readOnly
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <Button
        variant="outline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setLabel('Copied');
          } catch {
            setLabel('Select and copy manually');
          }
        }}>
        {label}
      </Button>
    </div>
  );
}

function RoleChange({
  owner,
  members,
  submit,
  busy,
}: Pick<Props, 'owner' | 'members'> & {
  submit: (form: FormData) => void;
  busy: boolean;
}) {
  const [open, setOpen] = useState(false);
  const editors = members.filter((m) => m.editor);
  const { action, title, description, disabled, restrictedActions } = owner
    ? {
        action: 'transfer',
        restrictedActions: null,
        title: 'Transfer Ownership',
        description: 'You will become a Collaborator. Choose the new Owner.',
        disabled: busy || !editors.length,
      }
    : {
        action: 'leave',
        restrictedActions: (
          <>
            <Button disabled title="Owner only">
              Delete Wedding
            </Button>
            <Button disabled>Transfer Ownership</Button>
          </>
        ),
        title: 'Leave Wedding',
        description: 'Leave this Wedding and lose access?',
        disabled: busy,
      };
  return (
    <>
      {restrictedActions}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          disabled={disabled}
          render={<Button variant="outline" />}>
          {title}
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <form action={submit} onSubmit={() => setOpen(false)}>
            <FieldGroup>
              {owner && (
                <Field>
                  <FieldLabel htmlFor="new-owner">New Owner</FieldLabel>
                  <NativeSelect id="new-owner" name="target" required>
                    {editors.map((m) => (
                      <NativeSelectOption key={m.id} value={m.id}>
                        {m.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
              )}
              <DialogFooter>
                <DialogClose
                  render={<Button type="button" variant="outline" />}>
                  Cancel
                </DialogClose>
                <Button type="submit" name="action" value={action}>
                  Confirm {action}
                </Button>
              </DialogFooter>
            </FieldGroup>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
