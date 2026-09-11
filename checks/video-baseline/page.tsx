'use client';
/* oxlint-disable next/no-img-element, next/no-html-link-for-pages, react/react-compiler */
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronRight,
  Menu,
  MessageCircle,
  Pause,
  Play,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

import {
  home,
  products as contentProducts,
  company,
  brand,
  site,
} from '@/content/site-data';
import { ResponsiveImage } from '@/components/responsive-image';
import { ContactDetails } from '@/components/contact-details';
const slides = home.heroSlides;
const stories = home.stories;
const products = contentProducts.map((p) => ({
  ...p,
  code: p.number,
  title: p.name,
  en: p.englishName,
}));

const menus = [
  {
    title: '产品介绍',
    groups: [
      [
        '汽车窗膜',
        'KC新能源汽车膜',
        'VE系列',
        'VP防护隔热膜',
        'X系列',
        '经典隔热膜',
        'K系列',
      ],
      [
        '漆面保护膜',
        '第三代车衣',
        '旗舰级产品',
        '升级加厚',
        '高端入门',
        '哑光车衣',
        'OCEAN系列',
      ],
    ],
  },
  {
    title: '案例分享',
    groups: [['案例中心', '案例分享', '产品介绍', '门店查询', '施工工艺']],
  },
  {
    title: '门店查询',
    groups: [['关于唯卡', '品牌介绍', '品牌故事', '新闻中心', '联系我们']],
  },
];

export default function Home() {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [cookie, setCookie] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const touchStart = useRef<number | null>(null);
  const story = stories.find((item) => item.id === detail);
  const service = detail && /查询|预约|联系|体验|经销商/.test(detail);
  const next = () =>
    setSlide((current) => (current + 1) % Math.max(1, slides.length));
  const previous = () =>
    setSlide(
      (current) => (current + slides.length - 1) % Math.max(1, slides.length),
    );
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
      detail ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const timer = window.setInterval(next, 6500);
    return () => window.clearInterval(timer);
  }, [paused, detail]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveMenu(null);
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
  function open(title: string) {
    setActiveMenu(null);
    setMobileMenu(false);
    if (title === '新闻中心')
      document.getElementById('news')?.scrollIntoView({ behavior: 'smooth' });
    else setDetail(title);
  }
  function onTouchEnd(event: React.TouchEvent<HTMLElement>) {
    if (touchStart.current === null) return;
    const delta = event.changedTouches[0].clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(delta) > 45) {
      if (delta > 0) previous();
      else next();
    }
  }
  const mark = (
    <span className="brand-mark" aria-hidden="true">
      <i />
      <i />
    </span>
  );
  return (
    <>
      <header
        className={`site-header ${scrolled ? 'is-scrolled' : ''}`}
        onMouseLeave={() => setActiveMenu(null)}
      >
        <nav className="nav-inner" aria-label="主导航">
          <a className="brand" href="/" aria-label="唯卡首页">
            {site.logo ? (
              <img className="custom-logo" src={site.logo} alt="" />
            ) : (
              mark
            )}
            <span className="brand-en">{site.brandEnglish}</span>
            <span className="brand-cn">{site.brandChinese}</span>
          </a>
          <div className="desktop-nav">
            {menus.map((menu) => (
              <button
                key={menu.title}
                className={
                  activeMenu === menu.title ? 'nav-item current' : 'nav-item'
                }
                aria-expanded={activeMenu === menu.title}
                onMouseEnter={() => setActiveMenu(menu.title)}
                onClick={() => {
                  window.location.assign(
                    menu.title === '产品介绍'
                      ? '/products/'
                      : menu.title === '案例分享'
                        ? '/cases/'
                        : '/stores/',
                  );
                }}
              >
                {menu.title}
              </button>
            ))}
          </div>
          <button className="nav-contact" onClick={() => open('联系我们')}>
            联系我们 <ArrowRight size={15} />
          </button>
          <button
            className="mobile-toggle"
            aria-label={mobileMenu ? '关闭菜单' : '打开菜单'}
            aria-expanded={mobileMenu}
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            {mobileMenu ? <X /> : <Menu />}
          </button>
        </nav>
        {activeMenu && (
          <div className="mega-menu">
            <div className="mega-inner">
              {menus
                .find((menu) => menu.title === activeMenu)
                ?.groups.map((group) => (
                  <div key={group[0]}>
                    <p>{group[0]}</p>
                    {group.slice(1).map((item) => (
                      <button key={item} onClick={() => open(item)}>
                        {item}
                        <ChevronRight size={14} />
                      </button>
                    ))}
                  </div>
                ))}
            </div>
          </div>
        )}
        {mobileMenu && (
          <div className="mobile-panel">
            {menus.map((menu) => (
              <details key={menu.title}>
                <summary>{menu.title}</summary>
                {menu.groups
                  .flatMap((group) => group.slice(1))
                  .map((item) => (
                    <button key={item} onClick={() => open(item)}>
                      {item}
                    </button>
                  ))}
              </details>
            ))}
            <button className="mobile-contact" onClick={() => open('联系我们')}>
              联系我们 <ArrowRight size={15} />
            </button>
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
          {slides.map((item, index) => {
            const Heading = index === 0 ? 'h1' : 'h2';
            return (
              <div
                key={item.id}
                className={`hero-slide slide-${index} ${index === slide ? 'active' : ''}`}
                aria-hidden={index !== slide}
              >
                <ResponsiveImage
                  src={item.desktopImage}
                  mobileSrc={item.mobileImage}
                  alt={item.title}
                  className="hero-photo"
                  width={1920}
                  height={820}
                  loading={index === 0 ? 'eager' : 'lazy'}
                />
                <div className="hero-shade" />
                <div className="hero-copy">
                  <p className="hero-eyebrow">{item.eyebrow}</p>
                  <Heading>
                    {item.title}
                    <strong>{item.highlight}</strong>
                  </Heading>
                  {item.subtitle && (
                    <p className="hero-subtitle">{item.subtitle}</p>
                  )}
                  <p className="hero-subtitle">{item.description}</p>
                  <div className="hero-actions">
                    <button
                      tabIndex={index === slide ? 0 : -1}
                      className="button button-brand"
                      onClick={() =>
                        item.ctaPrimaryLink
                          ? window.location.assign(item.ctaPrimaryLink)
                          : open(item.detail)
                      }
                    >
                      {item.ctaPrimary} <ArrowRight size={16} />
                    </button>
                    <button
                      tabIndex={index === slide ? 0 : -1}
                      className="button button-ghost"
                      onClick={() =>
                        item.ctaSecondaryLink
                          ? window.location.assign(item.ctaSecondaryLink)
                          : open('品牌介绍')
                      }
                    >
                      {item.ctaSecondary}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {slides.length === 0 && (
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
              <span>/ {String(slides.length).padStart(2, '0')}</span>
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
          <div className="section-heading">
            <p>PRODUCT SYSTEM</p>
            <h2 id="products-title">为每一程，留下专属保护</h2>
          </div>
          <div className="product-grid">
            {products.map((product) => (
              <a
                key={product.id}
                className="product-card"
                aria-label={`探索${product.title}`}
                href="/products/"
              >
                <img
                  src={product.image || undefined}
                  alt=""
                  loading="lazy"
                  width={640}
                  height={409}
                />
                <span className="product-overlay">
                  <b>{product.code}</b>
                  <i>{product.en}</i>
                  <strong>{product.title}</strong>
                  <em>
                    探索产品 <ArrowRight size={16} />
                  </em>
                </span>
              </a>
            ))}
          </div>
        </section>
        <section className="cases" aria-labelledby="cases-title">
          <div className="section-heading section-heading-row">
            <div>
              <p>SELECTED STORIES</p>
              <h2 id="cases-title">案例现场</h2>
            </div>
            <a className="text-link" href="/cases/">
              查看案例 <ArrowRight size={16} />
            </a>
          </div>
          <div className="case-grid">
            {stories.map((item, index) => (
              <a
                className={`case-card case-${index}`}
                key={item.id}
                href="/cases/"
              >
                <img
                  src={item.image || undefined}
                  alt={item.title}
                  loading="lazy"
                />
                <span>
                  <i>
                    {index === 0
                      ? 'VooCoo PPF'
                      : index === 1
                        ? 'WINDOW FILM'
                        : 'INSTALLATION'}
                  </i>
                  <strong>{item.title}</strong>
                  <em>
                    查看案例 <ArrowRight size={16} />
                  </em>
                </span>
              </a>
            ))}
          </div>
        </section>
        <button
          className="brand-film"
          onClick={() => open('唯卡品牌影片')}
          aria-label={home.video.title || '观看唯卡品牌影片'}
        >
          <img
            src={home.video.poster || '/assets/paint.jpg'}
            alt={home.video.title || '唯卡品牌展示'}
            loading="lazy"
            width={1920}
            height={855}
          />
          <span className="film-play">
            <i />
          </span>
          <small>{home.video.title || 'VooCoo FILM'}</small>
        </button>
        {home.sections.map((item) => (
          <section
            key={item.id}
            className={
              item.layout === 'right' ? 'window-section' : 'paint-section'
            }
            id={item.id}
            style={{
              backgroundImage: item.image ? `url("${item.image}")` : 'none',
            }}
          >
            <div className="section-container">
              <div className="product-copy">
                <p>{item.eyebrow}</p>
                <h2>{item.title}</h2>
                <hr />
                <p>{item.text}</p>
                {item.id === 'paint' && (
                  <div className="feature-list">
                    <span>
                      <b>01</b>耐候
                    </span>
                    <span>
                      <b>02</b>防护
                    </span>
                    <span>
                      <b>03</b>光泽
                    </span>
                  </div>
                )}
                {['paint', 'window'].includes(item.id) && (
                  <button
                    className={
                      item.id === 'paint'
                        ? 'button button-brand'
                        : 'button button-ghost'
                    }
                    onClick={() =>
                      open(item.id === 'paint' ? '漆面保护膜' : '汽车窗膜')
                    }
                  >
                    {item.id === 'paint' ? '了解漆面保护膜' : '了解汽车窗膜'}{' '}
                    <ArrowRight size={16} />
                  </button>
                )}
              </div>
            </div>
          </section>
        ))}
        <section
          id="brand"
          className="brand-statement"
          aria-label="唯卡品牌介绍"
        >
          <p>{brand.subtitle}</p>
          <strong>{site.brandEnglish}</strong>
          <div>
            <h2>{brand.title}</h2>
            <button className="text-link" onClick={() => open('品牌介绍')}>
              了解品牌 <ArrowRight size={16} />
            </button>
          </div>
        </section>
        <section className="news-section" id="news">
          <div className="section-heading section-heading-row">
            <div>
              <p>VooCoo JOURNAL</p>
              <h2>新闻资讯</h2>
            </div>
            <button className="text-link" onClick={() => open('全部资讯')}>
              全部资讯 <ArrowRight size={16} />
            </button>
          </div>
          <div className="news-grid">
            {stories.map((item) => (
              <article key={item.id}>
                <button
                  className="news-image"
                  onClick={() => open(item.id)}
                  aria-label={item.title}
                >
                  <img
                    src={item.image || undefined}
                    alt={item.title}
                    loading="lazy"
                  />
                  <time dateTime={item.date}>{item.date}</time>
                </button>
                <h3>{item.title}</h3>
                <button className="text-link" onClick={() => open(item.id)}>
                  阅读全文 <ArrowRight size={15} />
                </button>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer id="contact">
        <div className="footer-main">
          <div className="footer-company">
            <ContactDetails />
            <a className="footer-logo" href="/">
              {mark}
              {site.brandEnglish} <em>{site.brandChinese}</em>
            </a>
            <p>唯卡汽车膜 · 漆面保护膜 · 汽车窗膜</p>
            <p>{company.copyright}</p>
            <div>
              <button onClick={() => open('联系我们')}>联系我们</button>
              <button onClick={() => open('隐私政策')}>隐私政策</button>
              <button onClick={() => open('常见问题')}>常见问题</button>
            </div>
          </div>
          {[
            ['产品中心', '漆面保护膜', '汽车窗膜', '居家膜', '施工工艺'],
            ['案例中心', '案例分享', '产品介绍', '门店查询', '施工工艺'],
            ['关于唯卡', '品牌介绍', '品牌故事', '新闻中心', '联系我们'],
          ].map((group) => (
            <div className="footer-links" key={group[0]}>
              <h3>{group[0]}</h3>
              {group.slice(1).map((item) => (
                <button key={item} onClick={() => open(item)}>
                  {item}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="footer-bottom">
          <span>VooCoo · 唯卡</span>
          <span>为不凡而生</span>
        </div>
      </footer>
      <aside className="quick-tools" aria-label="快捷工具">
        <button onClick={() => open('联系我们')} aria-label="联系我们">
          <MessageCircle size={19} />
        </button>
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
          <button className="privacy-link" onClick={() => open('隐私政策')}>
            隐私条款
          </button>
        </section>
      )}
      <Dialog
        open={!!detail}
        onOpenChange={(value) => {
          if (!value) setDetail(null);
        }}
      >
        <DialogContent className="detail-dialog">
          <DialogTitle className="detail-title">
            {story?.title || detail}
          </DialogTitle>
          <DialogDescription>
            {service ? '唯卡客户服务' : 'VooCoo 唯卡 · 为不凡而生'}
          </DialogDescription>
          {story ? (
            <div className="article-detail">
              <time>{story.date}</time>
              <img src={story.image || undefined} alt={story.title} />
              <p>{story.text}</p>
            </div>
          ) : detail === '全部资讯' ? (
            <div className="article-list">
              {stories.map((item) => (
                <button key={item.id} onClick={() => setDetail(item.id)}>
                  <time>{item.date}</time>
                  <span>{item.title}</span>
                  <ChevronRight size={18} />
                </button>
              ))}
            </div>
          ) : detail === '唯卡品牌影片' ? (
            <div className="article-detail">
              {home.video.enabled && home.video.src ? (
                <>
                <video src={home.video.src} poster={home.video.poster || undefined} controls preload="metadata">
                  <track kind="captions" label="中文字幕" />
                </video>
                {home.video.description && <p>{home.video.description}</p>}
                </>
              ) : (
                <p>{home.video.description || '唯卡品牌影片即将上线，敬请期待。'}</p>
              )}
              {(!home.video.enabled || !home.video.src) && <img src={home.video.poster || '/assets/paint.jpg'} alt={home.video.title || '唯卡汽车膜产品展示'} />}
            </div>
          ) : detail && /品牌/.test(detail) ? (
            <div className="article-detail">
              {brand.image && <img src={brand.image} alt={brand.title} />}
              <h3>{brand.title}</h3>
              <p>{brand.text}</p>
              {brand.sections.map((s) => (
                <section key={s.id}>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                  {s.image && <img src={s.image} alt={s.title} />}
                </section>
              ))}
            </div>
          ) : service ? (
            <div className="service-detail">
              <ShieldCheck size={42} />
              <ContactDetails />
              <p>
                {detail === '联系我们'
                  ? company.phone ||
                    company.email ||
                    company.address ||
                    company.wechat
                    ? ''
                    : '唯卡服务联系方式即将公布。'
                  : '此项服务即将开放。'}
              </p>
              <p>我们正在完善服务信息，敬请关注后续更新。</p>
              <button
                className="button button-brand"
                onClick={() => setDetail(null)}
              >
                我知道了
              </button>
            </div>
          ) : (
            <div className="article-detail">
              <img
                src={`/assets/${detail && /窗膜|隔热|新能源|VE|VP|X系列|K系列|居家/.test(detail) ? 'window.png' : 'paint.jpg'}`}
                alt="唯卡汽车膜产品展示"
              />
              <p>
                {detail && /品牌/.test(detail)
                  ? brand.text
                  : '唯卡为不同车型与使用需求提供汽车膜选择，以精致的保护呈现爱车本色。产品规格、适配情况与养护要求，请以正式发布的产品资料为准。'}
              </p>
              <button
                className="button button-brand"
                onClick={() => setDetail('联系我们')}
              >
                咨询产品
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
