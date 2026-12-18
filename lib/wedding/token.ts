import { createHash } from 'node:crypto';
export function digest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
