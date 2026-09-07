import type { Metadata } from 'next';
/* oxlint-disable next/no-img-element */
import { ArrowRight } from 'lucide-react';
import { InnerPage } from '@/components/inner-page';
import { cases } from '@/content/site-data';

export const metadata: Metadata = { title: '案例分享｜VooCoo 唯卡', description: '查看 VooCoo 唯卡汽车漆面保护膜应用案例页面。当前案例内容为开发阶段示例。' };
export default function CasesPage() { return <InnerPage activeHref="/cases/" eyebrow="CASE STORIES" title={<>案例分享</>} description="每一辆车，都有属于自己的保护方式。当前案例内容为网站开发阶段示例，正式内容待客户提供。"><section className="inner-section"><div className="case-list">{cases.map((item, index) => <article className="case-detail" key={item.id}><img src={item.image} alt="" /><div><small>案例 {String(index + 1).padStart(2, '0')} · {item.category}</small><h2>{item.title}</h2><h3>{item.subtitle}</h3><p>{item.description}</p><button className="text-link">查看案例 <ArrowRight size={16} /></button></div></article>)}</div></section></InnerPage>; }
