'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import './case-lightbox.css';

type ImageSources = { gallery?: string; galleryWide?: string; preview?: string };

function GalleryImage({ sources, alt, loading = 'lazy', className }: {
  sources: string[];
  alt: string;
  loading?: 'eager' | 'lazy';
  className?: string;
}) {
  const [attempt, setAttempt] = useState(0);
  const source = sources[attempt];
  if (!source) return <div className="case-image-error" role="img" aria-label={alt}>图片暂不可用</div>;
  return <img className={className} src={source} alt={alt} loading={loading} decoding="async" onError={() => setAttempt((value) => value + 1)} />;
}

export function CaseLightbox({ images, title, imageMetadata }: { images: string[]; title: string; imageMetadata: Record<string, ImageSources> }) {
  const [index, setIndex] = useState(0);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const galleryRef = useRef<HTMLElement>(null);
  const count = images.length;
  const move = (step: number) => setIndex((current) => (current + step + count) % count);
  const returnToSingle = (selectedIndex = index) => {
    setIndex(selectedIndex);
    setOverviewOpen(false);
    requestAnimationFrame(() => galleryRef.current?.scrollIntoView({ block: 'start' }));
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (overviewOpen) {
        if (event.key === 'Escape') setOverviewOpen(false);
        return;
      }
      if (event.key === 'ArrowLeft') { event.preventDefault(); setIndex((current) => (current - 1 + count) % count); }
      if (event.key === 'ArrowRight') { event.preventDefault(); setIndex((current) => (current + 1) % count); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [count, overviewOpen]);

  if (!count) return null;
  const src = images[index];
  const meta = imageMetadata[src];
  const mainSources = [...new Set([meta?.galleryWide, src, meta?.gallery].filter((value): value is string => Boolean(value)))];

  return <section ref={galleryRef} className="case-detail-gallery" aria-label={`${title} 图片图库`}>
    {overviewOpen ? <div className="case-detail-gallery-overview">
      <div className="case-detail-gallery-overview-header"><strong>全部图片 · {count}</strong><button type="button" onClick={() => returnToSingle()}>返回单图浏览</button></div>
      <div className="case-detail-gallery-grid">{images.map((image, imageIndex) => {
        const sources = [...new Set([imageMetadata[image]?.preview, imageMetadata[image]?.gallery, image].filter((value): value is string => Boolean(value)))];
        return <button type="button" key={`${image}-${imageIndex}`} className="case-detail-gallery-thumb" onClick={() => returnToSingle(imageIndex)}>
          <GalleryImage sources={sources} alt={`${title} - 图片 ${String(imageIndex + 1).padStart(2, '0')}`} />
          <span>{String(imageIndex + 1).padStart(2, '0')}</span>
        </button>;
      })}</div>
    </div> : <>
    <div className="case-detail-gallery-count" aria-live="polite">{index + 1} / {count}</div>
    <div className="case-detail-gallery-stage"
      onTouchStart={(event) => { const touch = event.changedTouches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY }; }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        if (!start) return;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        move(dx < 0 ? 1 : -1);
      }}>
      <GalleryImage key={src} sources={mainSources} alt={`${title} - 图片 ${String(index + 1).padStart(2, '0')}`} loading="eager" className="case-detail-gallery-image" />
      <button type="button" className="case-detail-gallery-arrow previous" aria-label="上一张" onClick={() => move(-1)}><ArrowLeft /></button>
      <button type="button" className="case-detail-gallery-arrow next" aria-label="下一张" onClick={() => move(1)}><ArrowRight /></button>
    </div>
    <button type="button" className="case-detail-gallery-overview-button" onClick={() => setOverviewOpen(true)}>查看全部图片</button>
    </>}
  </section>;
}
