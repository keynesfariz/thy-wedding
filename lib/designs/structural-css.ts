import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

let cachedStructuralCss: Promise<string> | null = null;

async function readStructuralCss(): Promise<string> {
  const root = process.cwd();
  const [layer, base, rsvp, wishes, variants] = await Promise.all([
    readFile(join(root, 'node_modules/@ui-sdk/core/dist/layer.css'), 'utf8'),
    readFile(join(root, 'components/invitation/base.css'), 'utf8'),
    readFile(join(root, 'components/invitation/rsvp.css'), 'utf8'),
    readFile(join(root, 'components/invitation/wishes.css'), 'utf8'),
    readFile(join(root, 'components/invitation/variants.css'), 'utf8'),
  ]);
  return [
    layer,
    base.replace(/^@import[^;]+;\s*/gm, ''),
    rsvp,
    wishes,
    variants.replace(/^@import[^;]+;\s*/gm, ''),
  ].join('\n');
}

export function loadStructuralCss(): Promise<string> {
  if (!cachedStructuralCss) {
    cachedStructuralCss = readStructuralCss().catch((error) => {
      cachedStructuralCss = null;
      throw error;
    });
  }
  return cachedStructuralCss;
}
