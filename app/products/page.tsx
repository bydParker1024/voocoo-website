import type { Metadata } from 'next';
/* oxlint-disable next/no-img-element */
import { ArrowRight } from 'lucide-react';
import { InnerPage } from '@/components/inner-page';
import { ResponsiveImage } from '@/components/responsive-image';
import { products } from '@/content/site-data';

export const metadata: Metadata = { title: '产品介绍｜VooCoo 唯卡', description: '了解 VooCoo 唯卡汽车漆面保护产品的开发阶段产品信息。', alternates: { canonical: '/products/' }, openGraph: { title: '产品介绍｜VooCoo 唯卡', description: '了解 VooCoo 唯卡汽车漆面保护产品的开发阶段产品信息。' } };
export default function ProductsPage() { return <InnerPage activeHref="/products/" eyebrow="VooCoo PRODUCT SYSTEM" title={<>为每一程，<br />提供可靠保护</>} description="VooCoo 唯卡专注汽车漆面保护产品，针对不同使用环境与车辆需求提供多样化选择。"><section className="inner-section"><div className="section-heading"><p>PRODUCT LIST</p><h2>产品介绍</h2></div><div className="detail-grid">{products.map(product => <article className="detail-card" key={product.id}><ResponsiveImage src={product.image} mobileSrc={product.mobileImage} alt="VooCoo 产品展示占位图" width={640} height={440} /><div><small>{product.number} · {product.englishName}</small><h3>{product.name}</h3><p>{product.category}</p><span>{product.description}</span>{product.status === 'placeholder' && <b>产品资料待更新</b>}<button className="text-link" disabled>资料待更新 <ArrowRight size={16} /></button></div></article>)}</div></section></InnerPage>; }
