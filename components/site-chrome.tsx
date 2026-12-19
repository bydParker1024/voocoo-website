'use client';
/* oxlint-disable next/no-html-link-for-pages, next/no-img-element */

import { ArrowRight, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { site, company } from '@/content/site-data';
import { ContactDetails } from '@/components/contact-details';

const nav = site.navigation;
const mobileNav = nav;
export function Brand({ footer = false }: { footer?: boolean }) { return <a href="/" className={footer ? 'footer-logo' : 'brand'} aria-label="VooCoo 唯卡首页">{site.logo ? <img className="custom-logo" src={site.logo} alt="VooCoo 唯卡" /> : <><span className="brand-mark" aria-hidden="true"><i /><i /></span><span className="brand-en">{site.brandEnglish}</span><span className="brand-cn">{site.brandChinese}</span></>}</a>; }
export function Header({ activeHref = '' }: { activeHref?: string }) { const [open, setOpen] = useState(false); return <header className="site-header is-scrolled"><nav className="nav-inner" aria-label="主导航"><Brand /><div className="desktop-nav">{nav.map(item => <a key={item.href} href={item.href} className={activeHref === item.href ? 'nav-item current' : 'nav-item'}>{item.label}</a>)}</div><button className="mobile-toggle" aria-label={open ? '关闭菜单' : '打开菜单'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button></nav>{open && <div className="mobile-panel">{mobileNav.map(item => <a key={item.href} href={item.href} onClick={() => setOpen(false)}>{item.label}<ArrowRight size={16} /></a>)}</div>}</header>; }
export function Footer() {
  const qrCodes = company.qrCodes.filter((item) => item.visible && item.image);
  const [activeQr, setActiveQr] = useState<typeof qrCodes[number] | null>(null);
  const closeQr = () => setActiveQr(null);
  useEffect(() => {
    if (!activeQr) return;
    const previousOverflow = document.body.style.overflow;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') closeQr(); };
    document.body.style.overflow = 'hidden'; document.addEventListener('keydown', escape);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', escape); };
  }, [activeQr]);
  return <footer id="contact"><div className={`footer-main ${qrCodes.length ? '' : 'footer-without-qr'}`}><div className="footer-company"><Brand footer /><p>VooCoo 唯卡汽车膜 · 漆面保护膜 · 汽车窗膜</p><ContactDetails /></div><div className="footer-nav">{[['产品中心', ['/products/', '产品介绍']], ['案例中心', ['/cases/', '案例分享']], ['关于唯卡', ['/brand/', '品牌介绍'], ['/stores/', '门店查询'], ['/contact/', '联系我们']]].map(group => <div className="footer-links" key={group[0] as string}><h3>{group[0] as string}</h3>{group.slice(1).map(([href, label]) => <a key={label as string} href={href as string}>{label as string}</a>)}</div>)}</div>{qrCodes.length > 0 && <section className="footer-qr" aria-label="关注唯卡"><h3>关注唯卡</h3><div className="footer-qr-grid">{qrCodes.map((item) => <button className="footer-qr-card" key={item.id} type="button" onClick={() => setActiveQr(item)} aria-label={`放大查看${item.title || '唯卡'}二维码`}><img src={item.image} alt={item.title || '唯卡二维码'} width={160} height={160} /><strong>{item.title}</strong>{item.description && <span>{item.description}</span>}</button>)}</div></section>}</div><div className="footer-bottom"><span>VooCoo · 唯卡</span><span>{company.copyright}</span></div><div className="footer-records"><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">浙ICP备2026088516号</a><a href="https://beian.mps.gov.cn/#/query/webSearch?code=33010502013745" target="_blank" rel="noopener noreferrer"><img src="/police-record.svg" alt="公安备案标识" width={18} height={18} />浙公网安备33010502013745号</a></div>{activeQr && <div className="qr-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeQr(); }}><section className="qr-modal" role="dialog" aria-modal="true" aria-label={`${activeQr.title || '唯卡'}二维码`}><button className="qr-modal-close" type="button" onClick={closeQr} aria-label="关闭二维码预览"><X size={22} /></button><h2>{activeQr.title}</h2><img src={activeQr.image} alt={`${activeQr.title || '唯卡'}二维码`} width={420} height={420} /></section></div>}</footer>;
}
