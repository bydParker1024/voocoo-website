'use client';
/* oxlint-disable next/no-img-element, next/no-html-link-for-pages, react/react-compiler */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Menu,
  MessageCircle,
  Pause,
  Play,
  X,
} from 'lucide-react';

import {
  home,
  products as contentProducts,
  productSeries,
  cases as contentCases,
  site,
} from '@/content/site-data';
import { ResponsiveImage } from '@/components/responsive-image';
import { Brand, Footer } from '@/components/site-chrome';
import { textStyle } from '@/content/typography';
const hasImage = (src: string) => Boolean(src?.trim());
const desktopSlides = home.heroSlides.filter((item) => hasImage(item.desktopImage));
const mobileSlides = home.heroSlides.filter((item) => hasImage(item.mobileImage));
const heroTextStyle = (path: string, fallback: number) => ({ '--hero-font-size': textStyle(path, fallback).fontSize }) as React.CSSProperties;
const defaultHighlights = [{ bigChar: '高', title: '高透亮泽', english: 'HIGH GLOSS' }, { bigChar: '耐', title: '耐久防护', english: 'DURABLE PROTECTION' }, { bigChar: '自', title: '自修复涂层', english: 'SELF-HEALING COATING' }, { bigChar: '精', title: '精准贴合', english: 'PRECISION FIT' }];
const validCases = contentCases.filter((item) => item.visible && item.images.length);
const featuredCases = validCases.filter((item) => item.featured);
const homeCases = (featuredCases.length ? featuredCases : validCases).slice(0, 3);
const hasHomeVideo = Boolean(home.video.enabled && home.video.src);
const legacyHomeFeatures = (product: (typeof contentProducts)[number]) => [
  ['厚度', product.thickness],
  ['质保', product.warranty],
  ['涂层', product.coating],
  ['基材', product.material],
  ['胶水', product.adhesive],
]
  .filter(([, description]) => Boolean(description))
  .map(([title, description], index) => ({ id: `${product.id}-legacy-feature-${index}`, title, description }));
const productHomeFeatures = (product: (typeof contentProducts)[number]) =>
  Array.isArray(product.homeFeatures) ? product.homeFeatures : legacyHomeFeatures(product);

const primaryNavigation = site.navigation.filter((item) =>
  ['/products/', '/cases/', '/stores/'].includes(item.href),
);
const mobileNavigation = primaryNavigation.map((item) => ({ ...item, label: item.href === '/products/' ? '产品中心' : item.href === '/cases/' ? '案例中心' : item.label }));

export default function Home() {
  const [isMobile, setIsMobile] = useState(false);
  const [slide, setSlide] = useState(0);
  const homeSeries = productSeries.filter((series) => series.enabled && series.showOnHome);
  const [activeProductSeries, setActiveProductSeries] = useState(homeSeries[0]?.id || '');
  const [activeProductId, setActiveProductId] = useState('');
  const [mountedSlides, setMountedSlides] = useState<Set<string>>(() => new Set());
  const [paused, setPaused] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [cookie, setCookie] = useState(false);
  const [filmStarted, setFilmStarted] = useState(false);
  const [filmError, setFilmError] = useState(false);
  const startFilm = useCallback((video: HTMLVideoElement | null) => {
    if (video) void video.play().catch(() => {});
  }, []);
  const [scrolled, setScrolled] = useState(false);
  const touchStart = useRef<number | null>(null);
  const activeSlides = isMobile && mobileSlides.length ? mobileSlides : desktopSlides;
  const activeSeries = homeSeries.find((series) => series.id === activeProductSeries) || homeSeries[0];
  const activeSeriesImage = home.productIntro.seriesImages.find((item) => item.series.toLowerCase() === activeSeries?.id.toLowerCase()) || home.productIntro.seriesImages[0];
  const activeHighlights = activeSeriesImage?.highlights?.length === 4 ? activeSeriesImage.highlights : defaultHighlights;
  const seriesProducts = contentProducts.filter((product) => product.series.toLowerCase() === activeSeries?.id.toLowerCase());
  const activeProduct = seriesProducts.find((product) => product.id === activeProductId) || seriesProducts[0];
  const next = useCallback(() =>
    setSlide((current) => (current + 1) % Math.max(1, activeSlides.length)), [activeSlides.length]);
  const previous = () =>
    setSlide(
      (current) => (current + activeSlides.length - 1) % Math.max(1, activeSlides.length),
    );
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
    if (
      paused ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const timer = window.setInterval(next, 6500);
    return () => window.clearInterval(timer);
  }, [paused, next]);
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
  function onTouchEnd(event: React.TouchEvent<HTMLElement>) {
    if (touchStart.current === null) return;
    const delta = event.changedTouches[0].clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(delta) > 45) {
      if (delta > 0) previous();
      else next();
    }
  }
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
          aria-label="唯卡产品轮播"
          aria-roledescription="轮播图"
          onTouchStart={(event) => {
            touchStart.current = event.touches[0].clientX;
          }}
          onTouchEnd={onTouchEnd}
        >
          {activeSlides.map((item, index) => {
            const Heading = index === 0 ? 'h1' : 'h2';
            const sourceIndex = home.heroSlides.indexOf(item);
            return (
              <a
                key={item.id}
                className={`hero-slide slide-${index} ${index === slide ? 'active' : ''}`}
                aria-hidden={index !== slide}
                tabIndex={index === slide ? 0 : -1}
                href={item.ctaPrimaryLink || '/products/'}
                aria-label={`${item.title || '唯卡产品'}，进入产品介绍`}
              >
                {(index === slide || mountedSlides.has(item.id)) && <ResponsiveImage
                  src={item.desktopImage}
                  mobileSrc={item.mobileImage}
                  alt={item.title}
                  className="hero-photo"
                  width={2560}
                  height={744}
                  style={{ '--hero-image-scale': String((item.desktopImageScale ?? 100) / 100) } as React.CSSProperties}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  fetchPriority={index === 0 ? 'high' : 'low'}
                />}
                <div className="hero-shade" />
                <div className="hero-copy">
                  <p className="hero-eyebrow" style={textStyle(`home.heroSlides.${sourceIndex}.eyebrow`, 11)}>{item.eyebrow}</p>
                  <Heading>
                    <span style={heroTextStyle(`home.heroSlides.${sourceIndex}.title`, 72)}>{item.title}</span>
                    <strong style={heroTextStyle(`home.heroSlides.${sourceIndex}.highlight`, 72)}>{item.highlight}</strong>
                  </Heading>
                  {item.subtitle && (
                    <p className="hero-subtitle" style={textStyle(`home.heroSlides.${sourceIndex}.subtitle`, 18)}>{item.subtitle}</p>
                  )}
                  <p className="hero-subtitle" style={textStyle(`home.heroSlides.${sourceIndex}.description`, 18)}>{item.description}</p>
                </div>
              </a>
            );
          })}
          {activeSlides.length === 0 && (
            <div className="hero-copy">
              <h1>{site.brandChinese}</h1>
            </div>
          )}
          <div className="hero-controls">
            <button aria-label="上一张" onClick={previous}>
              <ArrowLeft size={19} />
            </button>
            <div className="slide-count">
              <b>{String(slide + 1).padStart(2, '0')}</b>
              <span>/ {String(activeSlides.length).padStart(2, '0')}</span>
              <i>
                <em key={slide} />
              </i>
            </div>
            <button aria-label="下一张" onClick={next}>
              <ArrowRight size={19} />
            </button>
            <button
              className="pause"
              aria-label={paused ? '播放轮播' : '暂停轮播'}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          </div>
        </section>
        <section className="products" aria-labelledby="products-title">
          <div className="home-product-module">
            <h2 id="products-title" className="sr-only">产品系列</h2>
            <ul className="home-product-benefits" aria-label="产品优点">
              {activeHighlights.map((feature, index) => <li key={`${feature.title}-${index}`}><b>{feature.bigChar || defaultHighlights[index].bigChar}</b><span>{feature.title || defaultHighlights[index].title}</span><small>{feature.english || defaultHighlights[index].english}</small></li>)}
            </ul>
            <section className="home-series-showcase" aria-label="产品系列展示">
              <div className="home-series-navigation">
                <div className="home-series-tabs" role="tablist" aria-label="产品系列">
                  {homeSeries.map((series) => (
                    <button key={series.id} role="tab" aria-selected={activeProductSeries === series.id} className={activeProductSeries === series.id ? 'active' : ''} onClick={() => { setActiveProductSeries(series.id); setActiveProductId(''); }}>
                      {series.englishName}
                    </button>
                  ))}
                </div>
                <a className="home-series-all" href="/products/">查看全部产品 <ArrowRight size={16} /></a>
              </div>
              <div className="home-series-tabs home-model-tabs" role="tablist" aria-label="产品型号">
                {seriesProducts.map((product) => (
                  <button key={product.id} role="tab" aria-selected={activeProduct?.id === product.id} className={activeProduct?.id === product.id ? 'active' : ''} onClick={() => setActiveProductId(product.id)}>
                    {product.name}
                  </button>
                ))}
              </div>
              <div className="home-series-detail" key={activeProduct?.id}>
                <span className="home-product-watermark" aria-hidden="true">{activeProduct?.name.split(/\s/)[0]}</span>
                <div className="home-series-copy">
                  <h3>{activeProduct?.name || activeSeries?.name}</h3>
                  <p>{activeProduct?.description || activeSeriesImage?.text || activeSeries?.description || '产品信息即将更新'}</p>
                  {activeProduct && <a href={`/products/?series=${activeProduct.series}#${activeProduct.id}`}>查看产品详情 <ArrowRight size={16} /></a>}
                </div>
                {activeProduct && <dl>{productHomeFeatures(activeProduct).map((feature) => <div key={feature.id}><dt>{feature.title}</dt><dd>{feature.description}</dd></div>)}</dl>}
              </div>
            </section>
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
        {hasHomeVideo && (
          <section className="home-brand-video" aria-label={home.video.title || '唯卡品牌影片'}>
        {filmStarted ? (
          <>
            <video
              key={home.video.src}
              src={home.video.src}
              poster={home.video.poster || undefined}
              controls
              playsInline
              preload="none"
              ref={startFilm}
              onError={() => setFilmError(true)}
            >
              <track kind="captions" label="中文字幕" />
            </video>
            {filmError && <p role="alert">视频暂时无法播放，请刷新后重试。</p>}
          </>
        ) : (
        <button
          className="brand-film"
          onClick={() => { setFilmError(false); setFilmStarted(true); }}
          aria-label={home.video.title || '观看唯卡品牌影片'}
        >
          <img
            src={home.video.poster || '/assets/paint.jpg'}
            alt={home.video.title || '唯卡品牌展示'}
            loading="lazy"
            decoding="async"
            width={1920}
            height={855}
          />
          <span className="film-play">
            <i />
          </span>
          <small>{home.video.title || 'VooCoo FILM'}</small>
        </button>
        )}
        </section>
        )}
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
