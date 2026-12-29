import { icons } from 'lucide-react';
import { z } from 'zod';

export type LucideIconName = keyof typeof icons;

export const LUCIDE_ICON_NAMES = Object.keys(icons) as LucideIconName[];

export function isLucideIconName(value: string): value is LucideIconName {
  return Object.hasOwn(icons, value);
}

export function formatLucideIconName(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}

export const optionalLucideIcon = z
  .string()
  .optional()
  .refine(
    (value) => value === undefined || value === '' || isLucideIconName(value),
    'Choose a valid icon.',
  )
  .transform((value) => (value ? (value as LucideIconName) : undefined));
