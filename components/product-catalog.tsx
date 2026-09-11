'use client';
/* oxlint-disable next/no-img-element */

import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { products } from '@/content/site-data';

const filters = [['ALL', '全部产品'], ['U', 'U系列'], ['V', 'V系列'], ['PC', 'PC系列'], ['S', 'S系列']] as const;

export function ProductCatalog() {
  const [active, setActive] = useState('ALL');
  useEffect(() => {
    const sync = () => setActive(new URLSearchParams(location.search).get('series') || 'ALL');
    sync(); window.addEventListener('popstate', sync); return () => window.removeEventListener('popstate', sync);
  }, []);
  const select = (series: string) => { setActive(series); history.replaceState(null, '', series === 'ALL' ? '/products/' : `/products/?series=${series}`); };
  return <>
    <div className="product-filters" role="tablist" aria-label="产品系列筛选">
      {filters.map(([key, label]) => <button key={key} className={active === key ? 'active' : ''} onClick={() => select(key)} role="tab" aria-selected={active === key}>{label}</button>)}
    </div>
    <div className="catalog-grid">
      {products.filter((product) => active === 'ALL' || product.series === active).map((product) => <article className="catalog-card" id={product.id} key={product.id}>
        <div className="catalog-visual">{product.image ? <img src={product.image} alt={product.name} width={640} height={440} loading="lazy" /> : <span aria-hidden="true">{product.series}</span>}</div>
        <div className="catalog-copy"><small>{product.englishName} · {product.seriesLabel}</small><h2>{product.name}</h2><p>{product.description}</p>
          <dl>{[['厚度', product.thickness], ['质保', product.warranty], ['基材', product.material], ['涂层', product.coating]].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <a href={`#${product.id}`} className="catalog-link">查看详情 <ArrowRight size={15} /></a>
        </div>
      </article>)}
    </div>
  </>;
}
