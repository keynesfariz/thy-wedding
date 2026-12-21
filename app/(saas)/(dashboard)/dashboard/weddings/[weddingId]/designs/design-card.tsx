'use client';
import Link from 'next/link';
import {
  useLayoutEffect,
  useActionState,
  useState,
  useTransition,
} from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogHeader,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/toast';
import { createDesign, renameDesign, deleteDesign } from './actions';

function useDesignAction() {
  const [pending, start] = useTransition();
  function run(action: () => Promise<string | null>, done?: () => void) {
    start(async () => {
      const error = await action();
      if (error) toast.error(error);
      else done?.();
    });
  }
  return { pending, run };
}

export function NewDesign({
  weddingId,
  full,
}: {
  weddingId: string;
  full: boolean;
}) {
  const [error, action, pending] = useActionState(
    createDesign.bind(null, weddingId),
    null,
  );
  return (
    <form action={action}>
      <Button type="submit" size="sm" disabled={pending || full}>
        {pending ? 'Creating…' : 'New Design from Scratch'}
      </Button>
      {error && (
        <p role="alert" className="text-destructive mt-2 text-sm">
          {error}
        </p>
      )}
    </form>
  );
}

type Props = {
  id: string;
  weddingId: string;
  name: string;
  working: string;
  published?: number;
};
export function DesignCard({ id, weddingId, name, working, published }: Props) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useLayoutEffect(() => () => setConfirming(false), []);
  const { pending, run } = useDesignAction();
  return (
    <Card size="sm">
      <CardHeader>
        {editing ? (
          <form
            action={(form) => {
              const value = String(form.get('name'));
              run(
                () => renameDesign(weddingId, id, value),
                () => setEditing(false),
              );
            }}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={id}>Design name</FieldLabel>
                <Input
                  id={id}
                  name="name"
                  required
                  maxLength={100}
                  defaultValue={name}
                />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={pending}>
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </Field>
            </FieldGroup>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="min-w-0">
              <h2 className="wrap-anywhere">{name}</h2>
            </CardTitle>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => setEditing(true)}>
              Rename
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Badge variant="secondary">{working}</Badge>
        {published ? (
          <Badge>Published v{published}</Badge>
        ) : (
          <Badge variant="outline">Draft</Badge>
        )}
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        <Button
          size="sm"
          render={
            <Link
              href={'/dashboard/weddings/' + weddingId + '/designs/' + id}
            />
          }>
          Open AI Design Canvas
        </Button>
        {!published && (
          <AlertDialog open={confirming} onOpenChange={setConfirming}>
            <AlertDialogTrigger
              render={
                <Button size="sm" variant="destructive" disabled={pending} />
              }>
              Delete
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="wrap-anywhere">
                  Delete {name}?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes the Design and all its versions.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => deleteDesign(weddingId, id),
                      () => setConfirming(false),
                    )
                  }>
                  Delete Design
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </CardFooter>
    </Card>
  );
}
