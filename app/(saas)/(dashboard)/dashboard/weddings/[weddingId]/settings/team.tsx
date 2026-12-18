'use client';
import { useActionState, useRef, useState } from 'react';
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
    <div className="
      space-y-5 rounded-xl border p-5
      [&_button]:rounded-lg [&_button]:border [&_button]:px-3 [&_button]:py-2
      [&_button:disabled]:opacity-50
      [&_form]:flex [&_form]:flex-wrap [&_form]:items-center [&_form]:gap-3
    ">
      <h2 className="font-semibold">Collaborators</h2>
      {!owner && <p>Owner only · Invites, removal and ownership transfer</p>}
      {members.map((m) => (
        <form action={submit} key={m.id}>
          {m.name}
          <span className="rounded-full bg-muted px-3">
            {m.editor ? 'Editor' : 'Owner'}
          </span>
          {m.editor && (
            <>
              <input type="hidden" name="target" value={m.id} />
              <button disabled={disabled} name="action" value="remove">
                Remove Editor
              </button>
            </>
          )}
        </form>
      ))}
      <form action={submit}>
        <input
          className="rounded-lg border p-2"
          type="email"
          name="email"
          placeholder="Editor email"
          aria-label="Editor email"
          required
          disabled={disabled}
        />
        <button name="action" value="invite" disabled={disabled}>
          Invite Collaborator
        </button>
      </form>
      {state.message && <p role="alert">{state.message}</p>}
      {state.link && <CopyLink key={state.link} path={state.link} />}
      <h2 className="font-semibold">Pending invites</h2>
      {invites.map((i) => (
        <form action={submit} key={i.id}>
          {i.email} · Invited {new Date(i.created_at).toUTCString()} · Expires{' '}
          {new Date(i.expires_at).toUTCString()}
          <input type="hidden" name="target" value={i.id} />
          <button disabled={disabled} name="action" value="revoke">
            Revoke
          </button>
        </form>
      ))}
      {!owner && (
        <button disabled title="Owner only">
          Delete Wedding
        </button>
      )}
      <RoleChange
        owner={owner}
        members={members}
        submit={submit}
        busy={busy}
      />{' '}
    </div>
  );
}
function CopyLink({ path }: { path: string }) {
  const [label, setLabel] = useState('Copy link');
  const url = window.location.origin + path;
  return (
    <div>
      <p>Copy this link now. It won’t be shown again.</p>
      <input
        aria-label="Invite link"
        readOnly
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setLabel('Copied');
          } catch {
            setLabel('Select and copy manually');
          }
        }}>
        {label}
      </button>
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
  const dialog = useRef<HTMLDialogElement>(null);
  const editors = members.filter((m) => m.editor);
  const action = owner ? 'transfer' : 'leave';
  return (
    <>
      {' '}
      <button
        disabled={!owner || !editors.length || busy}
        onClick={() => dialog.current?.showModal()}>
        Transfer Ownership
      </button>
      {!owner && (
        <button disabled={busy} onClick={() => dialog.current?.showModal()}>
          Leave Wedding
        </button>
      )}
      <dialog
        ref={dialog}
        className="
          m-auto max-w-sm space-y-4 rounded-xl p-6
          backdrop:bg-black/50
        ">
        <p>
          {owner
            ? 'You will become an Editor. Choose the new Owner.'
            : 'Leave this Wedding and lose access?'}
        </p>
        <form action={submit} onSubmit={() => dialog.current?.close()}>
          {owner && (
            <select name="target" aria-label="New Owner" required>
              {editors.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          )}
          <button type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button name="action" value={action}>
            Confirm {action}
          </button>
        </form>
      </dialog>
    </>
  );
}
