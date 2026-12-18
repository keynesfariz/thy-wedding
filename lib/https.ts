import { z } from 'zod';
export const https = z
  .url({ protocol: /^https$/, hostname: z.regexes.domain, abort: true })
  .refine((value) => {
    const url = new URL(value);
    return /^https:\/\//i.test(value) && !url.username && !url.password;
  }, 'Use an HTTPS link without credentials');
