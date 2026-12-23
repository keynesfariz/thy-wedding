import { LockKeyhole } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { Grip, Arrows, Item } from './sortable';
import { paid, visibility } from './sample';
import styles from './prototype.module.css';

export type Settings = {
  mode: string;
  owner: boolean;
  hidden: string[];
  toggle: (name: string) => void;
};
type RowProps = Settings & {
  name: string;
  start?: React.ReactNode;
  moves?: React.ReactNode;
};

function Visibility({
  name,
  shown,
  locked,
  toggle,
}: {
  name: string;
  shown: boolean;
  locked: boolean;
  toggle: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex w-16 shrink-0 items-center justify-center">
      <Switch
        aria-label={'Show ' + name}
        checked={shown}
        disabled={locked}
        onCheckedChange={(checked, details) => {
          if (!checked && paid.includes(name)) {
            details.cancel();
            setConfirm(true);
          } else toggle();
        }}
      />
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hide {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              You’ve paid for this feature. Guests won’t see it until you turn
              it back on.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                toggle();
                setConfirm(false);
              }}>
              Hide {name}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Row({ name, start, moves, mode, owner, hidden, toggle }: RowProps) {
  const shown = !hidden.includes(name);
  const { locked, status } = visibility(name, shown, owner);

  return (
    <div
      className={cn(
        styles.line,
        'flex min-h-13 items-center px-0.5 py-1 text-sm sm:px-2',
      )}>
      {start}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col px-1',
          mode === 'A' &&
            'sm:flex-row sm:items-center sm:justify-between sm:gap-3',
          !start && 'pl-3',
        )}>
        <span
          className={cn(
            'font-medium wrap-anywhere',
            !shown && 'text-muted-foreground',
          )}>
          {name}
        </span>
        <span className="text-foreground/65 flex items-center gap-1 text-xs wrap-anywhere">
          {locked && <LockKeyhole aria-hidden className="size-3 shrink-0" />}
          {status}
        </span>
      </div>
      <div
        className={cn(
          styles.controls,
          'flex items-center',
          mode === 'B' && 'flex-row-reverse',
        )}>
        <Visibility
          name={name}
          shown={shown}
          locked={locked}
          toggle={() => toggle(name)}
        />
        {moves}
      </div>
    </div>
  );
}

export function Fixed({
  names,
  settings,
  page,
}: {
  names: string[];
  settings: Settings;
  page?: boolean;
}) {
  return (
    <div className={cn('@container divide-y', !page && 'bg-muted/55')}>
      {names.map((name) => (
        <Row
          key={name}
          name={name}
          {...settings}
          start={
            !page && (
              <span className="text-muted-foreground grid size-10 shrink-0 place-items-center">
                <LockKeyhole className="size-3.5" aria-label="Fixed position" />
              </span>
            )
          }
          moves={!page && <span className="w-18 shrink-0" />}
        />
      ))}
    </div>
  );
}

export function Section({
  name,
  index,
  active,
  settings,
}: {
  name: string;
  index: number;
  active: boolean;
  settings: Settings;
}) {
  const mode = settings.mode;
  return (
    <Item
      value={name}
      data-mode={mode}
      data-landing={
        mode === 'B'
          ? String(index + 1).padStart(2, '0')
          : 'Position ' + (index + 1) + ' of 8'
      }
      className={cn(
        styles.row,
        'bg-card @container rounded-lg',
        mode === 'B' && 'border',
      )}>
      <motion.div
        layout={active ? false : 'position'}
        transition={{ duration: 0.16, ease: 'easeOut' }}>
        <Row
          name={name}
          {...settings}
          start={
            <Grip name={name} position={mode === 'B' ? index + 1 : undefined} />
          }
          moves={<Arrows name={name} index={index} />}
        />
      </motion.div>
    </Item>
  );
}
