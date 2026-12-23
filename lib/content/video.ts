import { https } from '@/lib/https';
import { z } from 'zod';

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const VIMEO_HOSTS = new Set(['vimeo.com', 'www.vimeo.com']);
const VIMEO_HASH = /^[a-zA-Z0-9]+$/;

function youtubeId({ hostname, pathname, searchParams }: URL) {
  if (hostname === 'youtu.be') return /^\/([\w-]{11})\/?$/.exec(pathname)?.[1];
  if (!YOUTUBE_HOSTS.has(hostname)) return;
  return pathname === '/watch'
    ? searchParams.get('v')
    : /^\/(?:shorts|embed|live)\/([\w-]{11})\/?$/.exec(pathname)?.[1];
}

function vimeoEmbed({ hostname, pathname, searchParams }: URL) {
  const queryHash = searchParams.get('h');
  if (queryHash !== null && !VIMEO_HASH.test(queryHash)) return;
  const match =
    hostname === 'player.vimeo.com'
      ? /^\/video\/(\d+)\/?$/.exec(pathname)
      : VIMEO_HOSTS.has(hostname)
        ? /^\/(\d+)(?:\/([a-zA-Z0-9]+))?\/?$/.exec(pathname)
        : null;
  if (!match) return;
  const hash = match[2] ?? queryHash;
  return `https://player.vimeo.com/video/${match[1]}${hash ? `?h=${hash}` : ''}`;
}

export const video = z
  .strictObject({
    url: z
      .string()
      .trim()
      .pipe(https)
      .pipe(z.string().refine((value) => !new URL(value).port)),
    provider: z.enum(['youtube', 'vimeo']).optional(),
    placement: z.enum(['hero', 'section', 'both']),
  })
  .transform(({ url, placement }, ctx) => {
    const link = new URL(url);
    const youtube = youtubeId(link);
    if (youtube && /^[\w-]{11}$/.test(youtube))
      return {
        provider: 'youtube' as const,
        url: 'https://www.youtube.com/embed/' + youtube,
        placement,
      };
    const vimeo = vimeoEmbed(link);
    if (vimeo)
      return {
        provider: 'vimeo' as const,
        url: vimeo,
        placement,
      };
    ctx.addIssue({
      code: 'custom',
      message: 'Use a YouTube or Vimeo video link.',
    });
    return z.NEVER;
  })
  .nullable();
