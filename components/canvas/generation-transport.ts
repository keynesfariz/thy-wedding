import { useEffect } from 'react';
import { terminal, type GenerationEvent } from '@/lib/designs/generation';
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

const errors = {
  en: {
    rate: (seconds: string | null) =>
      'Too many requests. Try again in ' + seconds + ' seconds.',
    limit: 'This Design has reached the 50-version limit.',
    running: 'A generation is already in progress.',
    credits: 'Top Up AI Credits to generate again.',
    invalid: 'Could not start generation. Check the prompt and references.',
  },
  id: {
    rate: (seconds: string | null) =>
      'Terlalu banyak permintaan. Coba lagi dalam ' + seconds + ' detik.',
    limit: 'Batas 50 versi desain tercapai.',
    running: 'Pembuatan desain masih berlangsung.',
    credits: 'Isi ulang Kredit AI untuk membuat desain lagi.',
    invalid:
      'Tidak dapat memulai. Periksa deskripsi dan referensi, lalu coba lagi.',
  },
};
export async function generationRejection(response: Response, locale = 'en') {
  const labels = errors[locale === 'id' ? 'id' : 'en'];
  const { error, runId } = await response.json();
  if (response.status === 429)
    return { message: labels.rate(response.headers.get('Retry-After')) };
  if (error === 'version_limit_reached') return { message: labels.limit };
  if (error === 'generation_in_progress')
    return { message: labels.running, runId: runId as string | undefined };
  return { message: response.status === 402 ? labels.credits : labels.invalid };
}

export function usePolling(
  base: string,
  reconnect: string | undefined,
  receive: (event: GenerationEvent) => void,
  unavailable: (id: string) => void,
) {
  useEffect(() => {
    if (!reconnect) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let misses = 0;
    async function check(id: string) {
      try {
        const res = await fetch(base + '/runs/' + id, {
          signal: controller.signal,
          cache: 'no-store',
        });

        // Reservation can still be in flight when the initial HTTP response is lost.
        if (res.status === 404 && ++misses < 5) throw Error();
        if (!res.ok && res.status < 500) {
          controller.signal.throwIfAborted();
          unavailable(id);
          return;
        }
        if (!res.ok) throw Error();
        const event: GenerationEvent = await res.json();
        controller.signal.throwIfAborted();
        receive(event);
        if (terminal(event)) return;
      } catch {
        if (controller.signal.aborted) return;
      }
      timer = setTimeout(() => void check(id), 1500);
    }
    void check(reconnect);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [base, receive, reconnect, unavailable]);
}
