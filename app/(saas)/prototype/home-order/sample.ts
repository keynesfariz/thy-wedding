import { useEffect, useState } from 'react';

export const first = ['Opening cover', 'Hero'];
export const last = ['Footer'];
const initial = [
  'Couple introduction',
  'Events',
  'Countdown',
  'Entourage',
  'Love Story',
  'Photo Gallery',
  'Video',
  'Wishes',
];
export const pages = ['RSVP', 'Gifts', 'FAQ'];
export const paid = ['Love Story', 'RSVP'];
const pending = 'Photo Gallery';
const unpaid = ['Video', 'Wishes', 'Gifts'];

export function visibility(name: string, shown: boolean, owner: boolean) {
  if (name === pending) return { status: 'In review', locked: true };
  const draft = unpaid.includes(name);
  const purchased = paid.includes(name);
  if (!owner && (draft || purchased))
    return { status: 'Owner only', locked: true };
  let status = 'Visible';
  if (draft) status = 'Unpaid draft';
  if (purchased) status = 'Paid';
  return { status: shown ? status : 'Hidden', locked: false };
}

type Save = { order: string[]; fail: boolean; previous: string[] | null };
export function useOrder() {
  const [saved, setSaved] = useState(initial);
  const [previous, setPrevious] = useState<string[] | null>(null);
  const [queue, setQueue] = useState<Save[]>([]);
  const [fail, setFail] = useState(false);
  const [message, setMessage] = useState('');
  const next = queue[0];
  const latest = queue.at(-1);
  const order = latest?.order ?? saved;
  const undo = latest ? latest.previous : previous;
  useEffect(() => {
    if (!next) return;
    const id = window.setTimeout(() => {
      if (next.fail) {
        setMessage('Save failed. Last saved order restored.');
        setQueue([]);
        return;
      }
      setSaved(next.order);
      setPrevious(next.previous);
      setMessage(next.previous ? 'Order saved' : 'Move undone');
      setQueue((rest) => rest.slice(1));
    }, 450);
    return () => window.clearTimeout(id);
  }, [next]);
  function change(value: string[], before: string[] | null = order) {
    if (value.every((key, index) => order[index] === key)) return;
    setQueue((rest) => [...rest, { order: value, fail, previous: before }]);
    setFail(false);
  }
  return {
    order,
    change: (value: string[]) => change(value),
    fail,
    setFail,
    message: next ? 'Saving…' : message,
    undo: undo && (() => change(undo, null)),
  };
}
