'use client';
/* oxlint-disable next/no-img-element, next/no-html-link-for-pages, react/react-compiler */
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Menu,
  MessageCircle,
  X,
} from 'lucide-react';

import {
  home,
  products as contentProducts,
  cases as contentCases,
  site,
} from '@/content/site-data';
import { ResponsiveImage } from '@/components/responsive-image';
import { Brand, Footer } from '@/components/site-chrome';
const hasImage = (src: string) => Boolean(src?.trim());
const desktopSlides = home.heroSlides.filter((item) => hasImage(item.desktopImage));
const mobileSlides = home.heroSlides.filter((item) => hasImage(item.mobileImage));
const products = contentProducts.map((p) => ({
  ...p,
  code: p.number,
  title: p.name,
  en: p.englishName,
}));
const productSeries = [
  ['V', 'V SERIES', 'V系列', '覆盖 7.5–9.5mil 多规格选择，满足不同防护需求。', '7.5–9.5mil', '5–10年质保', '万华 / 科思创', '亲水 / 疏水疏油涂层'],
  ['PC', 'PC SERIES', 'PC系列', '旗舰级高性能车衣，更高规格防护与更长质保周期。', '9.5mil', '15年质保', '聚碳酸酯 TPU', '纳米高分子疏水疏油涂层'],
  ['U', 'U SERIES', 'U系列', '均衡型隐形车衣，兼顾提亮、防护与耐久表现。', '8.5mil', '10年质保', '德国拜耳基材', '疏水涂层'],
  ['S', 'S SERIES', 'S系列', '兼顾漆面保护与视觉风格表达，提供亮黑与哑光等效果选择。', '7.5–8.5mil', '5–7年质保', '拜耳 TPU 基膜', '热修复疏水涂层'],
] as const;
const validCases = contentCases.filter((item) => item.visible && item.images.length);
const featuredCases = validCases.filter((item) => item.featured);
const homeCases = (featuredCases.length ? featuredCases : validCases).slice(0, 3);
const primaryNavigation = site.navigation.filter((item) =>
  ['/products/', '/cases/', '/stores/'].includes(item.href),
);
const mobileNavigation = primaryNavigation.map((item) => ({ ...item, label: item.href === '/products/' ? '产品中心' : item.href === '/cases/' ? '案例中心' : item.label }));

export default function Home() {
  const [isMobile, setIsMobile] = useState(false);
  const [slide, setSlide] = useState(0);
  const [mountedSlides, setMountedSlides] = useState<Set<string>>(() => new Set());
  const [mobileMenu, setMobileMenu] = useState(false);
  const [cookie, setCookie] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const activeSlides = isMobile && mobileSlides.length ? mobileSlides : desktopSlides;
  const next = useCallback(() =>
    setSlide((current) => (current + 1) % Math.max(1, activeSlides.length)), [activeSlides.length]);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 800px)');
    const sync = () => setIsMobile(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  useEffect(() => setSlide((current) => current % Math.max(1, activeSlides.length)), [activeSlides.length]);
  useEffect(() => {
    // oxlint-disable-next-line react/react-compiler
    try {
      setCookie(localStorage.getItem('weika-cookie') !== 'accepted');
    } catch {
      setCookie(true);
    }
  }, []);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(next, 6500);
    return () => window.clearInterval(timer);
  }, [next]);
  useEffect(() => {
    const currentSlide = activeSlides[slide];
    if (!currentSlide) return;
    setMountedSlides((current) => new Set(current).add(currentSlide.id));
    const nextSlide = activeSlides[(slide + 1) % activeSlides.length];
    const warmNext = () => nextSlide && setMountedSlides((current) => new Set(current).add(nextSlide.id));
    const idle = window.setTimeout(warmNext, 1200);
    return () => window.clearTimeout(idle);
  }, [activeSlides, slide]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenu(false);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
  return (
    <>
      <header
        className={`site-header ${scrolled ? 'is-scrolled' : ''}`}
      >
        <nav className="nav-inner" aria-label="主导航">
          <Brand />
          <div className="desktop-nav">
            {primaryNavigation.map((item) => (
              <a key={item.href} className="nav-item" href={item.href}>
                {item.label}
              </a>
            ))}
          </div>
          <a className="nav-contact" href="#contact">
            联系我们 <ArrowRight size={15} />
          </a>
          <button
            className="mobile-toggle"
            aria-label={mobileMenu ? '关闭菜单' : '打开菜单'}
            aria-expanded={mobileMenu}
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            {mobileMenu ? <X /> : <Menu />}
          </button>
        </nav>
        {mobileMenu && (
          <div className="mobile-panel">
            {mobileNavigation.map((item) => (
              <a key={item.href} href={item.href} onClick={() => setMobileMenu(false)}>
                {item.label}<ArrowRight size={16} />
              </a>
            ))}
          </div>
        )}
      </header>
      <main>
        <section
          className="hero"
          aria-label="唯卡品牌视觉"
          aria-roledescription="轮播图"
        >
          {activeSlides.map((item, index) => {
            return (
              <div
                key={item.id}
                className={`hero-slide slide-${index} ${index === slide ? 'active' : ''}`}
                aria-hidden={index !== slide}
              >
                {(index === slide || mountedSlides.has(item.id)) && <ResponsiveImage
                  src={item.desktopImage}
                  mobileSrc={item.mobileImage}
                  alt=""
                  className="hero-photo"
                  width={2560}
                  height={744}
                  style={{ '--hero-image-scale': String((item.desktopImageScale ?? 100) / 100) } as React.CSSProperties}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  fetchPriority={index === 0 ? 'high' : 'low'}
                />}
              </div>
            );
          })}
          {activeSlides.length === 0 && (
            <div className="hero-empty" aria-label="首页横幅图片待上传" />
          )}
        </section>
        <section className="products" aria-labelledby="products-title">
          <div className="section-heading product-system-heading">
            <div><p>PRODUCT SYSTEM</p><h2 id="products-title">为每一程，留下专属保护</h2></div>
            <div><span>唯卡隐形车衣拥有完整产品矩阵，覆盖 7.5–9.5mil 厚度、多种 TPU 基材与不同涂层体系，满足从基础防护到高阶光学防护的多样需求。</span><a className="text-link" href="/products/">探索全部产品 <ArrowRight size={16} /></a></div>
          </div>
          <div className="product-grid">
            {productSeries.map(([series, english, label, description, thickness, warranty, material, coating], index) => {
              const seriesProducts = products.filter((product) => product.series === series);
              const cover = seriesProducts.find((product) => product.image)?.image;
              return (
              <a
                key={series}
                className="product-card"
                aria-label={`探索${label}`}
                href={`/products/?series=${series}`}
              >
                {cover && <img src={cover} alt="" loading="lazy" decoding="async" width={640} height={409} />}
                <span className="product-overlay">
                  <b>{String(index + 1).padStart(2, '0')}</b><i>{english}</i><strong>{label}</strong><p>{description}</p>
                  <small>{thickness} · {warranty}<br />{material} · {coating}</small><em>探索 {label} <ArrowRight size={16} /></em>
                </span>
              </a>);
            })}
          </div>
        </section>
        <section className="cases" aria-labelledby="cases-title">
          <div className="section-heading section-heading-row">
            <div>
              <p>SELECTED STORIES</p>
              <h2 id="cases-title">案例现场</h2>
              <small>真实的选择 · 看得见的效果</small>
            </div>
            <a className="text-link" href="/cases/">
              查看全部案例 <ArrowRight size={16} />
            </a>
          </div>
          <div className="case-grid">
            {homeCases.map((item, index) => (
              <a
                className={`case-card case-${index}`}
                key={item.id}
                href={`/cases/${item.id}/`}
              >
                <img
                  src={item.previewImages[0] || item.images[0] || '/assets/paint.jpg'}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                />
                <span>
                  <i>CASE / {String(index + 1).padStart(2, '0')}</i>
                  <strong>{item.title}</strong>
                  {item.vehicle && <b>{item.vehicle}</b>}
                  <em>
                    查看案例 <ArrowRight size={16} />
                  </em>
                </span>
              </a>
            ))}
          </div>
        </section>
      </main>
      <Footer />
      <aside className="quick-tools" aria-label="快捷工具">
        <a href="#contact" aria-label="联系我们">
          <MessageCircle size={19} />
        </a>
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="返回顶部"
        >
          <ArrowUp size={19} />
        </button>
      </aside>
      {cookie && (
        <section className="cookie-notice" aria-label="Cookie 使用提示">
          <p>本网站使用 Cookies 暂存访问偏好，以改善用户体验。</p>
          <button
            onClick={() => {
              try {
                localStorage.setItem('weika-cookie', 'accepted');
              } catch {}
              setCookie(false);
            }}
          >
            同意
          </button>
        </section>
      )}
    </>
  );
}
