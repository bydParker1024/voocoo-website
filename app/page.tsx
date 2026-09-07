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
const slides = [
  {
    image: 'hero.png',
    eyebrow: 'VooCoo PAINT PROTECTION FILM',
    title: '漆面保护膜',
    accent: 'OCEAN 系列',
    subtitle: '多款产品满足不同需求　守护爱车宛若初见',
    detail: 'OCEAN系列',
  },
  {
    image: 'paint.jpg',
    eyebrow: 'VooCoo PAINT PROTECTION FILM',
    title: '精致的保护',
    accent: '不凡的选择',
    subtitle: '守护原车光彩　让每一程始终不凡',
    detail: '漆面保护膜',
  },
  {
    image: 'news-window.png',
    eyebrow: 'VooCoo WINDOW FILM',
    title: '隔热有道',
    accent: '舒适随行',
    subtitle: '清晰视野与舒适体验　一路从容向前',
    detail: '汽车窗膜',
  },
];
const products = [
  {
    code: '01',
    title: '漆面保护膜',
    en: 'VooCoo PPF',
    image: 'warranty.png',
    detail: '漆面保护膜',
  },
  {
    code: '02',
    title: '汽车窗膜',
    en: 'WINDOW FILM',
    image: 'booking.png',
    detail: '汽车窗膜',
  },
  {
    code: '03',
    title: '施工工艺',
    en: 'INSTALLATION',
    image: 'stores.png',
    detail: '施工工艺',
  },
];
const stories = [
  {
    title: '唯卡漆面保护膜 OCEAN 系列，守护爱车宛若初见',
    date: '2026-06-01',
    image: 'hero.png',
    text: '从通勤出行到远途旅行，车身漆面始终面对道路环境的考验。唯卡漆面保护膜以精致的保护，陪伴每一段旅程。OCEAN 系列提供多种外观选择，让爱车展现属于自己的风格。',
  },
  {
    title: '汽车隔热膜选购指南：让每一次出行更舒适',
    date: '2026-05-21',
    image: 'news-window.png',
    text: '选择汽车窗膜时，可以重点了解可见光透过率、隔热表现、夜间视野与电子信号兼容性。前挡与侧后挡的使用场景各不相同，建议到店体验实物，并结合车辆配置与日常驾驶习惯选择。',
  },
  {
    title: '认识漆面保护膜：材质、工艺与日常养护',
    date: '2026-05-20',
    image: 'news-paint.png',
    text: '漆面保护膜覆盖于原车漆表面，为车身增加一道保护。贴膜前的清洁、裁膜与边角处理，共同影响最终效果。施工后请遵循产品养护说明，定期清洁并检查膜面状态。',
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
  const story = stories.find((item) => item.title === detail);
  const service = detail && /查询|预约|联系|体验|经销商/.test(detail);
  const next = () => setSlide((current) => (current + 1) % slides.length);
  const previous = () =>
    setSlide((current) => (current + slides.length - 1) % slides.length);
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
            {mark}
            <span className="brand-en">VooCoo</span>
            <span className="brand-cn">唯卡</span>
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
                  window.location.assign(menu.title === '产品介绍' ? '/products/' : menu.title === '案例分享' ? '/cases/' : '/stores/');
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
                key={item.title}
                className={`hero-slide slide-${index} ${index === slide ? 'active' : ''}`}
                aria-hidden={index !== slide}
                style={{ backgroundImage: `url('/assets/${item.image}')` }}
              >
                <div className="hero-shade" />
                <div className="hero-copy">
                  <p className="hero-eyebrow">{item.eyebrow}</p>
                  <Heading>
                    {item.title}
                    <strong>{item.accent}</strong>
                  </Heading>
                  <p className="hero-subtitle">{item.subtitle}</p>
                  <div className="hero-actions">
                    <button
                      tabIndex={index === slide ? 0 : -1}
                      className="button button-brand"
                      onClick={() => open(item.detail)}
                    >
                      探索产品 <ArrowRight size={16} />
                    </button>
                    <button
                      tabIndex={index === slide ? 0 : -1}
                      className="button button-ghost"
                      onClick={() => open('品牌介绍')}
                    >
                      了解唯卡
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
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
                key={product.code}
                className="product-card"
                aria-label={`探索${product.title}`}
                href="/products/"
              >
                <img
                  src={`/assets/${product.image}`}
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
                key={item.title}
                href="/cases/"
              >
                <img
                  src={`/assets/${item.image}`}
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
          aria-label="观看唯卡品牌影片"
        >
          <img
            src="/assets/video-poster.png"
            alt="唯卡品牌展示：黑色豪华轿跑"
            loading="lazy"
            width={1920}
            height={855}
          />
          <span className="film-play">
            <i />
          </span>
          <small>VooCoo FILM · 01:24</small>
        </button>
        <section className="paint-section" id="paint">
          <div className="section-container">
            <div className="product-copy">
              <p>VooCoo PPF</p>
              <h2>
                精致的保护，
                <br />
                源于每一处细节。
              </h2>
              <hr />
              <p>
                伟大的品牌，总有成就不凡的力量。今天的唯卡，诠释出的是一种近乎不凡的气质。对于唯卡的消费者而言，唯卡是不凡身份的象征。
              </p>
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
              <button
                className="button button-brand"
                onClick={() => open('漆面保护膜')}
              >
                了解漆面保护膜 <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </section>
        <section className="window-section" id="window">
          <div className="section-container">
            <div className="product-copy">
              <p>WINDOW FILM</p>
              <h2>
                智能光谱选择技术，
                <br />
                让舒适自然发生。
              </h2>
              <hr />
              <p>
                唯卡汽车隔热膜，关注每一次出行的舒适与清晰。以精致工艺守护车内空间，让阳光与风景，一路恰到好处。
              </p>
              <button
                className="button button-ghost"
                onClick={() => open('汽车窗膜')}
              >
                了解汽车窗膜 <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </section>
        <section className="brand-statement" aria-label="唯卡品牌介绍">
          <p>VooCoo · BEYOND THE SURFACE</p>
          <strong>VooCoo</strong>
          <div>
            <h2>保护，不止于表面。</h2>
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
              <article key={item.title}>
                <button
                  className="news-image"
                  onClick={() => open(item.title)}
                  aria-label={item.title}
                >
                  <img
                    src={`/assets/${item.image}`}
                    alt={item.title}
                    loading="lazy"
                  />
                  <time dateTime={item.date}>{item.date}</time>
                </button>
                <h3>{item.title}</h3>
                <button className="text-link" onClick={() => open(item.title)}>
                  阅读全文 <ArrowRight size={15} />
                </button>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <div className="footer-main">
          <div className="footer-company">
            <a className="footer-logo" href="/">
              {mark}VooCoo <em>唯卡</em>
            </a>
            <p>唯卡汽车膜 · 漆面保护膜 · 汽车窗膜</p>
            <p>© 2026 VooCoo 唯卡。保留所有权利。</p>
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
          <DialogTitle className="detail-title">{detail}</DialogTitle>
          <DialogDescription>
            {service ? '唯卡客户服务' : 'VooCoo 唯卡 · 为不凡而生'}
          </DialogDescription>
          {story ? (
            <div className="article-detail">
              <time>{story.date}</time>
              <img src={`/assets/${story.image}`} alt={story.title} />
              <p>{story.text}</p>
            </div>
          ) : detail === '全部资讯' ? (
            <div className="article-list">
              {stories.map((item) => (
                <button key={item.title} onClick={() => setDetail(item.title)}>
                  <time>{item.date}</time>
                  <span>{item.title}</span>
                  <ChevronRight size={18} />
                </button>
              ))}
            </div>
          ) : detail === '唯卡品牌影片' ? (
            <div className="article-detail">
              <p>唯卡品牌影片即将上线，敬请期待。</p>
              <img src="/assets/paint.jpg" alt="唯卡汽车漆面保护展示" />
            </div>
          ) : service ? (
            <div className="service-detail">
              <ShieldCheck size={42} />
              <p>
                {detail === '联系我们'
                  ? '唯卡服务联系方式即将公布。'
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
                  ? '唯卡相信，每一种不凡都值得用心守护。从汽车窗膜到漆面保护膜，以专注的态度对待细节，让保护与美感相伴。'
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
