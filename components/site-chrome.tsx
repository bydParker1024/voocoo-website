'use client';
/* oxlint-disable next/no-html-link-for-pages, next/no-img-element */

import { ArrowRight, Menu, X } from 'lucide-react';
import { useState } from 'react';

import { site, company } from '@/content/site-data';
import { ContactDetails } from '@/components/contact-details';
const nav = site.navigation;
const mobileNav = nav.map(item => ({ ...item, label: item.href === '/products/' ? '产品中心' : item.href === '/cases/' ? '案例中心' : item.label }));
export function Brand({ footer = false }: { footer?: boolean }) { return <a href="/" className={footer ? 'footer-logo' : 'brand'} aria-label="VooCoo 唯卡首页">{site.logo ? <img className="custom-logo" src={site.logo} alt="VooCoo 唯卡" /> : <><span className="brand-mark" aria-hidden="true"><i /><i /></span><span className="brand-en">{site.brandEnglish}</span><span className="brand-cn">{site.brandChinese}</span></>}</a>; }
export function Header({ activeHref = '' }: { activeHref?: string }) { const [open, setOpen] = useState(false); return <header className="site-header is-scrolled"><nav className="nav-inner" aria-label="主导航"><Brand /><div className="desktop-nav">{nav.map(item => <a key={item.href} href={item.href} className={activeHref === item.href ? 'nav-item current' : 'nav-item'}>{item.label}</a>)}</div><a className="nav-contact" href="/#contact">联系我们 <ArrowRight size={15} /></a><button className="mobile-toggle" aria-label={open ? '关闭菜单' : '打开菜单'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button></nav>{open && <div className="mobile-panel">{mobileNav.map(item => <a key={item.href} href={item.href} onClick={() => setOpen(false)}>{item.label}<ArrowRight size={16} /></a>)}</div>}</header>; }
export function Footer() { return <footer id="contact"><div className="footer-main"><div className="footer-company"><Brand footer /><p>VooCoo 唯卡汽车膜 · 漆面保护膜 · 汽车窗膜</p><p>{company.copyright}</p><ContactDetails /></div>{[['产品中心', ['/products/', '产品介绍']], ['案例中心', ['/cases/', '案例分享']], ['关于唯卡', ['/products/#brand', '品牌介绍'], ['/stores/', '门店查询'], ['/#contact', '联系我们']]].map(group => <div className="footer-links" key={group[0] as string}><h3>{group[0] as string}</h3>{group.slice(1).map(([href, label]) => <a key={label as string} href={href as string}>{label as string}</a>)}</div>)}</div><div className="footer-bottom"><span>VooCoo · 唯卡</span><span>为不凡而生</span></div></footer>; }
