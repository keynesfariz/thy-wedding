'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { DashboardWish } from '@/lib/wishes/moderation';

type Props = {
  wish: DashboardWish | null;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export function DeleteWishDialog({
  wish,
  busy,
  onOpenChange,
  onConfirm,
}: Props) {
  if (!wish) return null;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Wish</DialogTitle>
          <DialogDescription>
            Permanently delete the Wish from{' '}
            <span className="text-foreground font-medium">
              {wish.author_name}
            </span>
            ? This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={busy} />}>
            Cancel
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={onConfirm}>
            {busy ? 'Deleting…' : 'Delete Wish'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
