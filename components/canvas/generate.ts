import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { GenerationEvent } from '@/lib/designs/generation';
import { toast } from '@/components/ui/toast';

function terminal({ phase }: GenerationEvent) {
  return phase === 'completed' || phase === 'failed';
}

export async function readGeneration(
  response: Response,
  receive: (event: GenerationEvent) => void,
) {
  const reader = response
    .body!.pipeThrough(new TextDecoderStream())
    .getReader();
  let tail = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) throw Error('Generation stream interrupted');
    const lines = (tail + value).split('\n');
    tail = lines.pop()!;
    for (const line of lines) {
      const event = JSON.parse(line) as GenerationEvent;
      receive(event);
      if (terminal(event)) return;
    }
  }
}

export async function generationRejection(response: Response) {
  const { error, runId } = await response.json();
  if (response.status === 429)
    return {
      message:
        'Too many requests. Try again in ' +
        response.headers.get('Retry-After') +
        ' seconds.',
    };
  if (error === 'version_limit_reached')
    return { message: 'This Design has reached the 50-version limit.' };
  if (error === 'generation_in_progress')
    return {
      message: 'A generation is already in progress.',
      runId: runId as string | undefined,
    };
  if (response.status === 402)
    return { message: 'Top Up AI Credits to generate again.' };
  return {
    message: 'Could not start generation. Check the prompt and references.',
  };
}

const phases = {
  reserving_credit: 'Reserving credit',
  generating: 'Generating',
  sanitizing: 'Sanitizing',
  completed: 'Completed',
  failed: 'Generation failed.',
};
type Brief = {
  vibes: string[];
  palette: string[];
  prompt: string;
  referenceIds: string[];
  parentVersionId: string;
};

export function useGeneration(designId: string, activeRun: string | null) {
  const router = useRouter();
  const base = '/api/designs/' + designId;
  const posting = useRef(false);
  const [streaming, setStreaming] = useState(false);
  const { reconnect, poll, report, message, receive } = useRun(
    base,
    activeRun,
    streaming,
  );
  async function generate(brief: Brief) {
    if (posting.current || reconnect) return;
    posting.current = true;
    setStreaming(true);
    report(phases.reserving_credit);
    let runId: string | null = null;
    try {
      const response = await fetch(base + '/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(brief),
      });
      if (!response.ok) {
        const rejected = await generationRejection(response);
        report(rejected.message);
        toast.error(rejected.message);
        poll(rejected.runId ?? null);
        router.refresh();
        return;
      }
      router.refresh();
      await readGeneration(response, (event) => {
        runId = event.runId;
        receive(event);
      });
    } catch {
      report('Connection lost. Checking generation status…');
      poll(runId);
      router.refresh();
    } finally {
      posting.current = false;
      setStreaming(false);
    }
  }
  return { message, busy: streaming || !!reconnect, generate };
}

function useRun(base: string, activeRun: string | null, streaming: boolean) {
  const router = useRouter();
  const [local, poll] = useState<string | null>(null);
  const [message, report] = useState('');
  const [finished, finish] = useState<string | null>(null);
  const run = local ?? activeRun;
  const reconnect = streaming || finished === run ? null : run;
  const receive = useCallback(
    (event: GenerationEvent) => {
      const status =
        phases[event.phase] + (event.refunded ? ' 1 AI Credit refunded.' : '');
      report(status);
      if (!terminal(event)) return;
      finish(event.runId);
      poll(null);
      if (event.phase === 'failed') toast.error(status);
      else toast.success('Generation completed');
      router.refresh();
    },
    [router],
  );
  useEffect(() => {
    if (!reconnect) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const res = await fetch(base + '/runs/' + reconnect, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!res.ok && res.status < 500) {
          finish(reconnect);
          report('Generation unavailable. Reload to check its status.');
          poll(null);
          return;
        }
        if (!res.ok) throw Error();
        const event: GenerationEvent = await res.json();
        if (controller.signal.aborted) return;
        receive(event);
        if (terminal(event)) return;
      } catch {
        if (controller.signal.aborted) return;
        report('Reconnecting to generation…');
      }
      timer = setTimeout(check, 1500);
    }
    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [base, receive, reconnect]);
  return { reconnect, poll, report, message, receive };
}
