'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { caseImageMetadata } from '@/content/case-image-metadata';
export function CaseLightbox({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState<number | null>(null);
  const close = () => setIndex(null);
  const move = (amount: number) => setIndex((current) => current === null ? null : (current + amount + images.length) % images.length);
  useEffect(() => { const key = (event: KeyboardEvent) => { if (index === null) return; if (event.key === 'Escape') close(); if (event.key === 'ArrowLeft') move(-1); if (event.key === 'ArrowRight') move(1); }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [index, images.length]);
  return <><div className="case-gallery">{images.map((src, imageIndex) => {
    const image = caseImageMetadata[src];
    const gallery = image?.gallery || src;
    const srcSet = image?.gallery ? `${gallery} ${image.galleryWidth}w, ${image.galleryWide} 1280w, ${src} ${image.fullWidth}w` : undefined;
    return <button key={src} className="case-gallery-item" onClick={() => setIndex(imageIndex)}><img src={gallery} srcSet={srcSet} sizes={srcSet ? '(max-width: 800px) calc(100vw - 40px), min(31vw, 416px)' : undefined} alt={`${title} - 图片 ${String(imageIndex + 1).padStart(2, '0')}`} width={image?.width} height={image?.height} loading={imageIndex === 0 ? 'eager' : 'lazy'} fetchPriority={imageIndex === 0 ? 'high' : 'auto'} decoding="async" onError={(event) => { if (event.currentTarget.src !== new URL(src, location.href).href) { event.currentTarget.removeAttribute('srcset'); event.currentTarget.src = src; } }} /><span>{String(imageIndex + 1).padStart(2, '0')}</span></button>;
  })}</div>{index !== null && <div className="case-lightbox" role="dialog" aria-modal="true" aria-label={`${title} 图片浏览`} onClick={close}><button className="case-lightbox-close" aria-label="关闭" onClick={close}><X /></button><button className="case-lightbox-nav previous" aria-label="上一张" onClick={(event) => { event.stopPropagation(); move(-1); }}><ArrowLeft /></button><img src={images[index]} alt={`${title} - 图片 ${String(index + 1).padStart(2, '0')}`} onClick={(event) => event.stopPropagation()} /><button className="case-lightbox-nav next" aria-label="下一张" onClick={(event) => { event.stopPropagation(); move(1); }}><ArrowRight /></button><b>{String(index + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}</b></div>}</>;
}
