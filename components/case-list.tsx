'use client';

import { ArrowRight, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

type CaseItem = { id: string; title: string; vehicle: string; productId: string; brandId: string; constructionDate?: string; coverImage: string; photoCount: number; previewImages: string[] };
type Product = { id: string; name: string };
type Brand = { id: string; name: string };
const pageSize = 9;
const brandSorter = new Intl.Collator('zh-Hans-u-co-pinyin', { sensitivity: 'base' });

export function CaseList({ cases, products, brands }: { cases: CaseItem[]; products: Product[]; brands: Brand[] }) {
  const [page, setPage] = useState(1);
  const [productId, setProductId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [brandQuery, setBrandQuery] = useState('');
  const [isBrandDropdownOpen, setIsBrandDropdownOpen] = useState(false);
  const brandFilterRef = useRef<HTMLLabelElement>(null);
  const sortedBrands = useMemo(() => [...brands].sort((a, b) => brandSorter.compare(a.name, b.name)), [brands]);
  const selectedBrand = brands.find((brand) => brand.id === brandId);
  const matchingBrands = sortedBrands.filter((brand) => brand.name.includes(brandQuery));
  const filteredCases = useMemo(() => cases.filter((item) => (!productId || item.productId === productId) && (!brandId || item.brandId === brandId)), [cases, productId, brandId]);
  const pages = Math.max(1, Math.ceil(filteredCases.length / pageSize));
  useEffect(() => {
    const close = (event: MouseEvent) => { if (!brandFilterRef.current?.contains(event.target as Node)) setIsBrandDropdownOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setIsBrandDropdownOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape); };
  }, []);
  useEffect(() => {
    const requested = Number(new URLSearchParams(window.location.search).get('page'));
    const valid = Math.min(pages, Math.max(1, Number.isInteger(requested) ? requested : 1));
    setPage(valid);
    if (requested && requested !== valid) { const url = new URL(window.location.href); valid === 1 ? url.searchParams.delete('page') : url.searchParams.set('page', String(valid)); window.history.replaceState({}, '', url); }
  }, [pages]);
  const resetPage = () => { setPage(1); const url = new URL(window.location.href); url.searchParams.delete('page'); window.history.replaceState({}, '', url); };
  const shown = useMemo(() => filteredCases.slice((page - 1) * pageSize, page * pageSize), [filteredCases, page]);
  const changePage = (next: number) => { const valid = Math.min(pages, Math.max(1, next)); setPage(valid); const url = new URL(window.location.href); valid === 1 ? url.searchParams.delete('page') : url.searchParams.set('page', String(valid)); window.history.pushState({}, '', url); document.querySelector('.case-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const reset = () => { resetPage(); setProductId(''); setBrandId(''); setBrandQuery(''); setIsBrandDropdownOpen(false); };
  return <><section className="case-filters" aria-label="案例筛选"><strong>案例筛选</strong><label>产品<select value={productId} onChange={(event) => { resetPage(); setProductId(event.target.value); }}><option value="">全部产品</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label><label className="case-brand-filter" ref={brandFilterRef}>汽车品牌<input value={isBrandDropdownOpen ? brandQuery : selectedBrand?.name || ''} onFocus={() => { setBrandQuery(''); setIsBrandDropdownOpen(true); }} onClick={() => { if (!isBrandDropdownOpen) { setBrandQuery(''); setIsBrandDropdownOpen(true); } }} onChange={(event) => { setBrandQuery(event.target.value); setIsBrandDropdownOpen(true); }} placeholder="搜索品牌" aria-expanded={isBrandDropdownOpen} aria-controls="case-brand-options" />{isBrandDropdownOpen && <div className="case-brand-options" id="case-brand-options" role="listbox"><button type="button" onClick={() => { resetPage(); setBrandId(''); setBrandQuery(''); setIsBrandDropdownOpen(false); }}>全部品牌</button>{matchingBrands.map((brand) => <button type="button" role="option" aria-selected={brand.id === brandId} className={brand.id === brandId ? 'active' : ''} key={brand.id} onClick={() => { resetPage(); setBrandId(brand.id); setBrandQuery(''); setIsBrandDropdownOpen(false); }}>{brand.name}</button>)}</div>}</label><button className="case-filter-reset" type="button" onClick={reset}><RotateCcw size={15} />重置</button></section><div className="case-list">{shown.map((item, offset) => { const index = (page - 1) * pageSize + offset; const images = item.previewImages.length ? item.previewImages : [item.coverImage]; return <article className="case-detail case-list-card" key={item.id}><div className="case-previews">{images.map((src, imageIndex) => <div className="case-preview" key={src}><img src={src} alt={`${item.title} - 图片 ${String(imageIndex + 1).padStart(2, '0')}`} width={520} height={680} loading={offset === 0 && imageIndex === 0 ? 'eager' : 'lazy'} fetchPriority={offset === 0 && imageIndex === 0 ? 'high' : 'auto'} decoding="async" /></div>)}</div><div><small>CASE / {String(index + 1).padStart(2, '0')}</small><div className="case-title-row"><h2>{item.title}</h2>{item.vehicle && <h3>{item.vehicle}</h3>}</div>{item.constructionDate && <p>施工时间 {item.constructionDate}</p>}<b className="case-photo-count">{item.photoCount} PHOTOS</b><a className="text-link" href={`/cases/${item.id}/${page > 1 ? `?page=${page}` : ''}`}>查看完整案例 <ArrowRight size={16} /></a></div></article>; })}{!filteredCases.length && <div className="case-empty"><p>暂无符合筛选条件的案例</p><button type="button" onClick={reset}>重置筛选</button></div>}{pages > 1 && <nav className="case-pagination" aria-label="案例分页"><button disabled={page === 1} onClick={() => changePage(page - 1)}>上一页</button>{Array.from({ length: pages }, (_, index) => <button key={index} className={page === index + 1 ? 'active' : ''} onClick={() => changePage(index + 1)} aria-current={page === index + 1 ? 'page' : undefined}>{index + 1}</button>)}<button disabled={page === pages} onClick={() => changePage(page + 1)}>下一页</button></nav>}</div></>;
}
