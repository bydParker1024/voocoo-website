import type { Metadata } from 'next';
/* oxlint-disable next/no-img-element */
import { ArrowRight } from 'lucide-react';
import { InnerPage } from '@/components/inner-page';
import { products } from '@/content/site-data';

export const metadata: Metadata = { title: '产品介绍｜VooCoo 唯卡', description: '了解 VooCoo 唯卡汽车漆面保护产品的开发阶段产品信息。' };
export default function ProductsPage() { return <InnerPage activeHref="/products/" eyebrow="VooCoo PRODUCT SYSTEM" title={<>为每一程，<br />提供可靠保护</>} description="VooCoo 唯卡专注汽车漆面保护产品，针对不同使用环境与车辆需求提供多样化选择。"><section className="inner-section"><div className="section-heading"><p>PRODUCT LIST</p><h2>产品介绍</h2></div><div className="detail-grid">{products.map(product => <article className="detail-card" key={product.id}><img src={product.image} alt="" /><div><small>{product.number} · {product.englishName}</small><h3>{product.name}</h3><p>{product.category}</p><span>{product.description}</span><b>{product.tag}</b><button className="text-link">了解产品 <ArrowRight size={16} /></button></div></article>)}</div></section></InnerPage>; }
