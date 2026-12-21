import { setTimeout } from 'node:timers/promises';
import { createServer } from 'node:http';
import { starterCss } from '../lib/designs/starter';

type Output = { cssOverrides: string; tokens?: Record<string, string> };
export function mockGemini(
  reply: (payload: string) => Output | Promise<Output>,
) {
  return createServer(async (req, res) => {
    if (req.method === 'GET') return res.end('ready');
    let payload = '';
    for await (const part of req) payload += part;
    const text = JSON.stringify({
      summary: 'Rose',
      tokens: {},
      googleFonts: [],
      ...(await reply(payload)),
    });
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

// No global scenario counter. Each Playwright worker can drive its own Wedding.
if (process.argv[1] === import.meta.filename) {
  mockGemini(async (payload) => {
    // Keep the first call open while the browser observes the streamed generating phase.
    if (
      payload.includes('Rose garden') &&
      !payload.includes('ten valid style rules')
    )
      await setTimeout(1500);
    if (payload.includes('Navy border'))
      return { cssOverrides: starterCss, tokens: { '--tw-accent': '#234567' } };
    if (
      payload.includes('Rose garden') &&
      payload.includes('romantic') &&
      payload.includes('#862344') &&
      payload.includes('ten valid style rules')
    )
      return { cssOverrides: starterCss, tokens: { '--tw-accent': '#862344' } };
    return { cssOverrides: '#tw-hero{position:fixed}' };
  }).listen(Number(process.argv[2]), '127.0.0.1');
}
