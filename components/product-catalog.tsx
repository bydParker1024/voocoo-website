'use client';
/* oxlint-disable next/no-img-element */

import { productHomeFeatures } from '@/lib/product-features';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { products, productSeries } from '@/content/site-data';

export function ProductCatalog() {
  const [active, setActive] = useState('ALL');
  const [detailProductId, setDetailProductId] = useState<string | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const enabledSeries = productSeries.filter((series) => series.enabled);
  const filters = [['ALL', '全部产品'], ...enabledSeries.map((series) => [series.id, series.name])];
  const visibleProducts = products.filter((product) => enabledSeries.some((series) => series.id.toLowerCase() === product.series.toLowerCase()) && (active === 'ALL' || product.series.toLowerCase() === active.toLowerCase()));
  const detailProduct = products.find((product) => product.id === detailProductId);
  useEffect(() => {
    const sync = () => setActive(new URLSearchParams(location.search).get('series') || 'ALL');
    sync(); window.addEventListener('popstate', sync); return () => window.removeEventListener('popstate', sync);
  }, []);
  useEffect(() => {
    if (!detailProduct) return;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && setDetailProductId(null);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [detailProduct]);
  const select = (series: string) => { setActive(series); history.replaceState(null, '', series === 'ALL' ? '/products/' : `/products/?series=${series}`); };
  return <>
    <div className="catalog-intro">
      <div><p>VOOCOO PRODUCT SYSTEM</p><h2>以系列为线索，快速找到适合的产品。</h2></div>
      <span>共 {visibleProducts.length} 款产品 · {enabledSeries.length} 个专业系列</span>
    </div>
    <div className="catalog-toolbar">
      <div className="product-filters" role="tablist" aria-label="产品系列筛选">
        {filters.map(([key, label]) => <button key={key} className={active === key ? 'active' : ''} onClick={() => select(key)} role="tab" aria-selected={active === key}>{label}</button>)}
      </div>
      <p>当前显示 <b>{visibleProducts.length}</b> 款</p>
    </div>
    {enabledSeries.filter(series => series.id === active && series.description).map(series => <p key={series.id} className="catalog-toolbar">{series.description}</p>)}
    <div className="catalog-grid catalog-grid-redesign">
      {visibleProducts.map((product) => <article className="catalog-card catalog-card-redesign" id={product.id} key={product.id}>
        <div className="catalog-visual">{product.image || product.mobileImage ? <picture>{product.mobileImage && <source media="(max-width: 800px)" srcSet={product.mobileImage} />}<img src={product.image || product.mobileImage} alt={product.name} width={640} height={440} loading="lazy" /></picture> : <span aria-hidden="true">{product.series}</span>}<em>{product.number}</em></div>
        <div className="catalog-copy"><small>{product.englishName}</small><div className="catalog-title"><h2>{product.name}</h2><b>{enabledSeries.find(s => s.id.toLowerCase() === product.series.toLowerCase())?.name || product.seriesLabel}</b></div>{product.subtitle && <p>{product.subtitle}</p>}<p>{product.description}</p>{product.category && <small>{product.category}</small>}
          <dl>{productHomeFeatures(product).map(({ id, title, description }) => <div key={id}><dt>{title}</dt><dd>{description}</dd></div>)}</dl>
          {(product.detailImages.length > 0 || product.detailContent || product.features.length > 0 || product.specs.length > 0 || product.tags.length > 0) && <button className="catalog-detail-trigger" onClick={() => setDetailProductId(product.id)}>查看详情 <ArrowRight size={16} /></button>}
        </div>
      </article>)}
    </div>
    {detailProduct && <dialog className="product-detail-overlay" open aria-modal="true" aria-label={`${detailProduct.name} 产品详情`}>
      <button className="product-detail-backdrop" onClick={() => setDetailProductId(null)} aria-label="关闭产品详情" />
      <section className="product-detail-viewer">
        <header><div><small>{detailProduct.englishName}</small><h2>{detailProduct.name}</h2></div><button ref={closeButton} onClick={() => setDetailProductId(null)} aria-label="关闭产品详情"><X size={22} /></button></header>
        <div className="product-detail-images">
          <div className="product-detail-text">
            <p>{detailProduct.tags.join(' · ')}</p>
            {detailProduct.detailContent && <p>{detailProduct.detailContent}</p>}
            {detailProduct.features.length > 0 && <ul>{detailProduct.features.map((feature,i) => <li key={i}>{feature}</li>)}</ul>}
            {detailProduct.specs.map(({name,value},i) => <p key={i}><strong>{name}</strong> {value}</p>)}
          </div>
          {detailProduct.detailImages.map((src, index) => <img key={src} src={src} alt={`${detailProduct.name} 产品详情 ${index + 1}`} loading="lazy" decoding="async" />)}</div>
      </section>
    </dialog>}
  </>;
}
