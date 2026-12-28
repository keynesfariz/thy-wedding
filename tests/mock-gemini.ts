import { starterCss } from '../lib/designs/starter';
import { setTimeout } from 'node:timers/promises';
import { createServer } from 'node:http';
import { generatedCss, artDirection } from './generated-style';

type Output = { cssOverrides: string } | typeof artDirection;
export function mockGemini(
  reply: (payload: string, flash: boolean) => Output | Promise<Output>,
) {
  return createServer(async (req, res) => {
    if (req.method === 'GET') return res.end('ready');
    let payload = '';
    for await (const part of req) payload += part;
    const result = await reply(
      payload,
      !!req.url?.includes('gemini-2.5-flash'),
    );
    const text = JSON.stringify(
      'cssOverrides' in result ? { summary: 'Rose', ...result } : result,
    );
    res.setHeader('content-type', 'application/json');
    res.end(
      JSON.stringify({
        candidates: [
          {
            content: { role: 'model', parts: [{ text }] },
            finishReason: 'STOP',
          },
        ],
        usageMetadata: {
          promptTokenCount: 100,
          candidatesTokenCount: 500,
          totalTokenCount: 600,
        },
      }),
    );
  });
}

function directionFor(payload: string) {
  if (payload.includes('Navy border')) return 'Navy border';
  if (payload.includes('Slow floral')) return 'Slow floral';
  if (
    ['Rose garden', 'romantic', '#862344'].every((item) =>
      payload.includes(item),
    )
  )
    return 'Rose garden';
  return 'Unusable CSS';
}
// No global scenario counter. Each Playwright worker can drive its own Wedding.
if (process.argv[1] === import.meta.filename) {
  mockGemini(async (payload, flash) => {
    if (flash) {
      const home = directionFor(payload);
      return {
        ...artDirection,
        changes: home === 'Navy border' ? ['--tw-accent'] : [],
        pages: { ...artDirection.pages, home },
        tokens: {
          ...artDirection.tokens,
          '--tw-accent': home === 'Navy border' ? '#234567' : '#862344',
        },
      };
    }
    if (payload.includes('Slow floral')) await setTimeout(4000);
    if (/Navy border|Slow floral/.test(payload))
      return { cssOverrides: generatedCss };
    if (payload.includes('Rose garden')) {
      if (payload.includes('Missing styles for Events, RSVP, Gifts, FAQ'))
        return { cssOverrides: generatedCss };
      await setTimeout(2500);
      return { cssOverrides: starterCss };
    }
    return {
      cssOverrides:
        generatedCss + '.tw-input{background:url(https://invalid.example)}',
    };
  }).listen(Number(process.argv[2]), '127.0.0.1');
}
