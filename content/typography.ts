import type { CSSProperties } from 'react';
import { site } from './site-data';

export function textStyle(path: string, fallback: number): CSSProperties {
  const size = site.textSizes[path];
  return { fontSize: `${Math.min(160, Math.max(8, Number.isFinite(size) ? size : fallback))}px` };
}
