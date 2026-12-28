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
  },
  id: {
    reserving_credit: '1 dari 3 · Memahami gaya Anda',
    generating: '2 dari 3 · Membuat desain Anda',
    sanitizing: '3 dari 3 · Memeriksa desain Anda',
    completed: 'Desain selesai dibuat',
    failed: 'Pembuatan desain gagal. Pilih Generate untuk mencoba lagi.',
    refunded: ' 1 Kredit AI dikembalikan.',
    connecting: 'Memeriksa status pembuatan desain…',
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
function describe(event: GenerationEvent | null, labels: Labels, busy = false) {
  if (!event) return busy ? labels.connecting : '';
  return labels[event.phase] + (event.refunded ? labels.refunded : '');
}

function usePendingVersion(
  versions: StudioModel['versions'],
  event: GenerationEvent | null,
  refresh: () => void,
) {
  const pending =
    !!event?.versionId &&
    !versions.some((version) => version.id === event.versionId);
  useEffect(() => {
    if (!pending) return;
    const retry = setInterval(refresh, 3000);
    return () => clearInterval(retry);
  }, [refresh, pending]);
  return pending;
}
function useRunStatus(
  { activeRun, versions, working }: StudioModel,
  labels: Labels,
) {
  const { refresh } = useRouter();
  const [event, record] = useState<GenerationEvent | null>(null);
  const [notice, report] = useState('');
  const [local, poll] = useState<string>();
  const [version, remember] = useState(working.id);
  if (version !== working.id) {
    remember(working.id);
    if (event?.phase === 'failed') record(null);
    report('');
  }
  const current =
    activeRun && activeRun.id !== event?.runId
      ? {
          runId: activeRun.id,
          phase: activeRun.phase as GenerationEvent['phase'],
        }
      : event;
  const pending = usePendingVersion(versions, event, refresh);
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
  return {
    receive,
    local,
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
  const { receive, local, current, pending, notice, report, poll, record } =
    useRunStatus(studio, labels);
  const reconnect = terminal(current) ? undefined : (local ?? current?.runId);
  const busy = streaming || !!reconnect || pending;
  const request = useRef<{ runId: string; body: string } | null>(null);
  const locale = studio.structure.locale;
  const submit = useCallback(
    async (runId: string, body: string) => {
      if (posting.current) return;
      posting.current = true;
      setStreaming(true);
      report('');
      poll(undefined);
      record(null);
      try {
        const response = await fetch(base + '/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        });
        if (response.status >= 500) throw Error();
        if (!response.ok) {
          const rejected = await generationRejection(response, locale);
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
    },
    [base, locale, poll, receive, record, refresh, report],
  );
  const retry = useCallback(
    (id: string) => {
      // A request lost before reaching the server has no status to read.
      // Replay the exact payload under the original reservation key.
      if (request.current?.runId === id) void submit(id, request.current.body);
    },
    [submit],
  );
  usePolling(base, streaming ? undefined : reconnect, receive, retry);
  async function generate(brief: GenerationBrief) {
    if (posting.current || busy) return;
    const runId = crypto.randomUUID();
    const body = JSON.stringify({ ...brief, runId });
    request.current = { runId, body };
    await submit(runId, body);
  }

  return {
    message: notice || describe(current, labels, busy),
    progress: current ? percent[current.phase] : null,
    busy,
    generate,
  };
}
