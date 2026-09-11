'use client';
import { ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
type CaseItem = { id: string; title: string; vehicle: string; product: string; date: string; description: string; images: string[]; previewImages: string[] };
const pageSize = 9;
export function CaseList({ cases }: { cases: CaseItem[] }) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(cases.length / pageSize));
  useEffect(() => {
    const requested = Number(new URLSearchParams(window.location.search).get('page'));
    const valid = Math.min(pages, Math.max(1, Number.isInteger(requested) ? requested : 1));
    setPage(valid);
    if (requested && requested !== valid) {
      const url = new URL(window.location.href);
      valid === 1 ? url.searchParams.delete('page') : url.searchParams.set('page', String(valid));
      window.history.replaceState({}, '', url);
    }
  }, [pages]);
  const shown = useMemo(() => cases.slice((page - 1) * pageSize, page * pageSize), [cases, page]);
  const changePage = (next: number) => { const valid = Math.min(pages, Math.max(1, next)); setPage(valid); const url = new URL(window.location.href); valid === 1 ? url.searchParams.delete('page') : url.searchParams.set('page', String(valid)); window.history.pushState({}, '', url); document.querySelector('.case-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  return <div className="case-list">
    {shown.map((item, offset) => { const index = (page - 1) * pageSize + offset; const images = (item.previewImages.length ? item.previewImages : item.images).slice(0, 3); return <article className="case-detail case-list-card" key={item.id}><div className="case-previews">{images.map((src, imageIndex) => <div className="case-preview" key={src}><img src={src} alt={`${item.title} - 图片 ${String(imageIndex + 1).padStart(2, '0')}`} width={520} height={680} loading="lazy" /></div>)}</div><div><small>CASE / {String(index + 1).padStart(2, '0')}</small><h2>{item.title}</h2><dl className="case-meta">{item.vehicle && <><dt>车型</dt><dd>{item.vehicle}</dd></>}{item.product && <><dt>使用产品</dt><dd>{item.product}</dd></>}{item.date && <><dt>日期</dt><dd>{item.date}</dd></>}</dl>{item.description && <p>{item.description}</p>}<b className="case-photo-count">{item.images.length} PHOTOS</b><a className="text-link" href={`/cases/${item.id}/${page > 1 ? `?page=${page}` : ''}`}>查看完整案例 <ArrowRight size={16} /></a></div></article>; })}
    {!cases.length && <p className="case-empty">案例资料持续更新中</p>}
    {pages > 1 && <nav className="case-pagination" aria-label="案例分页"><button disabled={page === 1} onClick={() => changePage(page - 1)}>上一页</button>{Array.from({ length: pages }, (_, index) => <button key={index} className={page === index + 1 ? 'active' : ''} onClick={() => changePage(index + 1)} aria-current={page === index + 1 ? 'page' : undefined}>{index + 1}</button>)}<button disabled={page === pages} onClick={() => changePage(page + 1)}>下一页</button></nav>}
  </div>;
}
