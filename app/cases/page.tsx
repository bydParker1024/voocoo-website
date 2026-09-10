import { ArrowRight } from 'lucide-react';
import { InnerPage } from '@/components/inner-page';
import { cases } from '@/content/site-data';
import { pageMetadata } from '@/content/metadata';
export const metadata = pageMetadata('cases');
const previews = (item: (typeof cases)[number]) => (item.previewImages.length ? item.previewImages : item.images).slice(0, 3);
export default function CasesPage() {
  const visibleCases = cases.filter((item) => item.visible && item.images.length);
  return <InnerPage activeHref="/cases/" eyebrow="CASE STORIES" title={<>案例分享</>} description="每一辆车，都有属于自己的保护方式。当前案例内容为网站开发阶段示例，正式内容待客户提供。"><section className="inner-section"><div className="case-list">
    {visibleCases.map((item, index) => { const images = previews(item); return <article className="case-detail case-list-card" key={item.id}><div className="case-previews" style={{ gridTemplateColumns: `repeat(${images.length}, minmax(0, 1fr))` }}>{images.map((src, imageIndex) => <div className="case-preview" key={src}><img src={src} alt={`${item.title} - 图片 ${String(imageIndex + 1).padStart(2, '0')}`} width={520} height={680} loading="lazy" /></div>)}</div><div><small>CASE / {String(index + 1).padStart(2, '0')}</small><h2>{item.title}</h2>{item.description && <p>{item.description}</p>}<b className="case-photo-count">{item.images.length} PHOTOS</b><a className="text-link" href={`/cases/${item.id}/`}>查看完整案例 <ArrowRight size={16} /></a></div></article>; })}
    {!visibleCases.length && <p className="case-empty">案例资料持续更新中</p>}
  </div></section></InnerPage>;
}
