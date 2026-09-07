/* oxlint-disable next/no-html-link-for-pages */
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Footer, Header } from '@/components/site-chrome';

export function InnerPage({ eyebrow, title, description, children }: { eyebrow: string; title: ReactNode; description: string; children: ReactNode }) { return <><Header /><main className="inner-page"><section className="inner-hero"><p>{eyebrow}</p><h1>{title}</h1><span>{description}</span><a className="button button-brand" href="/#brand">了解 VooCoo <ArrowRight size={16} /></a></section>{children}</main><Footer /></>; }
