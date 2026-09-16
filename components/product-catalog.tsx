'use client';
/* oxlint-disable next/no-img-element */

import { useEffect, useState } from 'react';
import { products } from '@/content/site-data';

const filters = [['ALL', '全部产品'], ['U', 'U系列'], ['V', 'V系列'], ['PC', 'PC系列'], ['S', 'S系列']] as const;

export function ProductCatalog() {
  const [active, setActive] = useState('ALL');
  const visibleProducts = products.filter((product) => active === 'ALL' || product.series === active);
  useEffect(() => {
    const sync = () => setActive(new URLSearchParams(location.search).get('series') || 'ALL');
    sync(); window.addEventListener('popstate', sync); return () => window.removeEventListener('popstate', sync);
  }, []);
  const select = (series: string) => { setActive(series); history.replaceState(null, '', series === 'ALL' ? '/products/' : `/products/?series=${series}`); };
  return <>
    <div className="catalog-intro">
      <div><p>VOOCOO PRODUCT SYSTEM</p><h2>以系列为线索，快速找到适合的产品。</h2></div>
      <span>共 {products.length} 款产品 · 4 个专业系列</span>
    </div>
    <div className="catalog-toolbar">
      <div className="product-filters" role="tablist" aria-label="产品系列筛选">
        {filters.map(([key, label]) => <button key={key} className={active === key ? 'active' : ''} onClick={() => select(key)} role="tab" aria-selected={active === key}>{label}</button>)}
      </div>
      <p>当前显示 <b>{visibleProducts.length}</b> 款</p>
    </div>
    <div className="catalog-grid catalog-grid-redesign">
      {visibleProducts.map((product) => <article className="catalog-card catalog-card-redesign" id={product.id} key={product.id}>
        <div className="catalog-visual">{product.image ? <img src={product.image} alt={product.name} width={640} height={440} loading="lazy" /> : <span aria-hidden="true">{product.series}</span>}<em>{product.number}</em></div>
        <div className="catalog-copy"><small>{product.englishName}</small><div className="catalog-title"><h2>{product.name}</h2><b>{product.seriesLabel}</b></div><p>{product.description}</p>
          <dl>{[['厚度', product.thickness], ['质保', product.warranty], ['基材', product.material], ['涂层', product.coating]].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </div>
      </article>)}
    </div>
  </>;
}
