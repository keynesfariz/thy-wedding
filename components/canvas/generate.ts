import type { structuredStyle } from '@/lib/designs/manual';
import type { z } from 'zod';
import type { StudioModel } from '@/lib/designs/studio';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { terminal, type GenerationEvent } from '@/lib/designs/generation';
import { toast } from '@/components/ui/toast';

import {
  readGeneration,
  generationRejection,
  usePolling,
} from './generation-transport';
const copy = {
  en: {
    reserving_credit: '1 of 3 · Understanding your style',
    generating: '2 of 3 · Creating your design',
    sanitizing: '3 of 3 · Checking your design',
    completed: 'Generation completed',
    failed: 'Generation failed. Select Generate to retry.',
    refunded: ' 1 AI Credit refunded.',
    connecting: 'Checking generation status…',
    unavailable: 'Generation unavailable. Reload to check its status.',
  },
  id: {
    reserving_credit: '1 dari 3 · Memahami gaya Anda',
    generating: '2 dari 3 · Membuat desain Anda',
    sanitizing: '3 dari 3 · Memeriksa desain Anda',
    completed: 'Desain selesai dibuat',
    failed: 'Pembuatan desain gagal. Pilih Generate untuk mencoba lagi.',
    refunded: ' 1 Kredit AI dikembalikan.',
    connecting: 'Memeriksa status pembuatan desain…',
    unavailable: 'Status tidak tersedia. Muat ulang untuk memeriksa.',
  },
};
const percent = {
  reserving_credit: 25,
  generating: 50,
  sanitizing: 75,
  completed: 100,
  failed: null,
};
export type GenerationBrief = {
  preview?: z.infer<typeof structuredStyle>;
  vibes: string[];
  palette: string[];
  prompt: string;
  referenceIds: string[];
  parentVersionId: string;
};

type Labels = typeof copy.en;
function describe(event: GenerationEvent, labels: Labels) {
  return labels[event.phase] + (event.refunded ? labels.refunded : '');
}

function useRunStatus({ activeRun, versions }: StudioModel, labels: Labels) {
  const { refresh } = useRouter();
  const [event, record] = useState<GenerationEvent | null>(null);
  const [notice, report] = useState('');
  const [local, poll] = useState<string>();
  const current =
    activeRun && activeRun.id !== event?.runId
      ? {
          runId: activeRun.id,
          phase: activeRun.phase as GenerationEvent['phase'],
        }
      : event;
  const reconnect = terminal(current) ? undefined : (local ?? current?.runId);
  const pending =
    !!event?.versionId &&
    !versions.some((version) => version.id === event.versionId);
  const receive = useCallback(
    (next: GenerationEvent) => {
      report('');
      record(next);
      if (!terminal(next)) return;
      poll(undefined);
      if (next.phase === 'failed') toast.error(describe(next, labels));
      else toast.success(labels.completed);
      refresh();
    },
    [refresh, labels],
  );
  const unavailable = useCallback(
    (id: string) => {
      poll(undefined);
      record({ phase: 'failed', runId: id });
      report(labels.unavailable);
      refresh();
    },
    [refresh, labels],
  );
  useEffect(() => {
    if (!pending) return;
    const retry = setInterval(refresh, 3000);
    return () => clearInterval(retry);
  }, [refresh, pending]);
  return {
    receive,
    unavailable,
    reconnect,
    current,
    pending,
    notice,
    report,
    poll,
    record,
  };
}

export function useGeneration(studio: StudioModel) {
  const { refresh } = useRouter();
  const labels = copy[studio.structure.locale === 'id' ? 'id' : 'en'];
  const base = '/api/designs/' + studio.designId;
  const posting = useRef(false);
  const [streaming, setStreaming] = useState(false);
  const {
    receive,
    unavailable,
    reconnect,
    current,
    pending,
    notice,
    report,
    poll,
    record,
  } = useRunStatus(studio, labels);
  const busy = streaming || !!reconnect || pending;
  usePolling(base, streaming ? undefined : reconnect, receive, unavailable);
  async function generate(brief: GenerationBrief) {
    if (posting.current || busy) return;
    posting.current = true;
    setStreaming(true);
    report('');
    record(null);
    const runId = crypto.randomUUID();
    try {
      const response = await fetch(base + '/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...brief, runId }),
      });
      if (response.status >= 500) throw Error();
      if (!response.ok) {
        const rejected = await generationRejection(
          response,
          studio.structure.locale,
        );
        report(rejected.message);
        toast.error(rejected.message);
        poll(rejected.runId);
        refresh();
        return;
      }
      refresh();
      await readGeneration(response, receive);
    } catch {
      poll(runId);
      refresh();
    } finally {
      posting.current = false;
      setStreaming(false);
    }
  }

  const status = current
    ? describe(current, labels)
    : busy
      ? labels.connecting
      : '';
  return {
    message: notice || status,
    progress: current ? percent[current.phase] : null,
    busy,
    generate,
  };
}
