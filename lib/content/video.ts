import { https } from '@/lib/https';
import { z } from 'zod';
function youtubeId({ hostname, pathname, searchParams }: URL) {
  if (hostname === 'youtu.be') return /^\/([\w-]{11})\/?$/.exec(pathname)?.[1];
  if (!['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(hostname))
    return;
  if (pathname === '/watch') return searchParams.get('v');
  return /^\/(?:shorts|embed|live)\/([\w-]{11})\/?$/.exec(pathname)?.[1];
}
function vimeoId({ hostname, pathname }: URL) {
  if (hostname === 'player.vimeo.com')
    return /^\/video\/(\d+)\/?$/.exec(pathname)?.[1];
  if (['www.vimeo.com', 'vimeo.com'].includes(hostname))
    return /^\/(\d+)\/?$/.exec(pathname)?.[1];
}
export const video = z
  .strictObject({
    url: https.pipe(z.string().refine((value) => !new URL(value).port)),
    provider: z.enum(['youtube', 'vimeo']).optional(),
    placement: z.enum(['hero', 'section', 'both']),
  })
  .transform(({ url, placement }, ctx) => {
    const link = new URL(url);
    const youtube = youtubeId(link);
    if (youtube && /^[\w-]{11}$/.test(youtube))
      return {
        provider: 'youtube',
        url: 'https://www.youtube.com/embed/' + youtube,
        placement,
      };
    const vimeo = vimeoId(link);
    if (vimeo)
      return {
        provider: 'vimeo',
        url: 'https://player.vimeo.com/video/' + vimeo,
        placement,
      };
    ctx.addIssue({
      code: 'custom',
      message: 'Use a YouTube or Vimeo video link.',
    });
    return z.NEVER;
  })
  .nullable();
