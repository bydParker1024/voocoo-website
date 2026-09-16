/* oxlint-disable next/no-html-link-for-pages */
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Footer, Header } from '@/components/site-chrome';
import { site } from '@/content/site-data';

export function InnerPage({ eyebrow, title, description, children, activeHref, compact = false }: { eyebrow: string; title: ReactNode; description: string; children: ReactNode; activeHref: string; compact?: boolean }) { const page = activeHref === '/products/' ? 'products' : activeHref === '/cases/' ? 'cases' : null; const height = page ? site.innerHeroHeights[page] : undefined; return <><Header activeHref={activeHref} /><main className="inner-page"><section className={compact ? "inner-hero inner-hero-compact" : "inner-hero"} style={height ? { '--inner-hero-height': `${height}px` } as React.CSSProperties : undefined}><div className="inner-return"><a href="/" className="back-home"><ArrowLeft size={18} aria-hidden="true" /><span>返回首页</span></a></div><p>{eyebrow}</p><h1>{title}</h1><span>{description}</span>{!compact && <a className="button button-brand" href="/products/#brand">了解 VooCoo <ArrowRight size={16} /></a>}</section>{children}</main><Footer /></>; }
