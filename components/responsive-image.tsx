/* oxlint-disable next/no-img-element */
import type { CSSProperties } from 'react';

type ResponsiveImageProps = { src: string; mobileSrc?: string; alt: string; className?: string; style?: CSSProperties; width: number; height: number; loading?: 'eager' | 'lazy'; fetchPriority?: 'high' | 'low' | 'auto'; };
export function ResponsiveImage({ src, mobileSrc, alt, className, style, width, height, loading = 'lazy', fetchPriority }: ResponsiveImageProps) { return src || mobileSrc ? <picture>{mobileSrc && <source media="(max-width: 800px)" srcSet={mobileSrc} />}<img className={className} style={style} src={src || mobileSrc} alt={alt} width={width} height={height} loading={loading} decoding="async" fetchPriority={fetchPriority} /></picture> : null; }
