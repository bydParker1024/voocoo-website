'use client';
// Local reference assets are served as-is; this project has no image optimization service.
/* Static Web Server deployment uses native links; no RSC navigation service. */
/* oxlint-disable next/no-img-element, next/no-html-link-for-pages */
import { useEffect, useState } from 'react';
import { ArrowUp, ChevronLeft, ChevronRight, ShieldCheck, MapPin, CalendarDays, Menu, UserRound, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';

const menus = [
  { title: '产品中心', groups: [['汽车窗膜', 'KC新能源汽车膜', 'VE系列', 'VP防护隔热膜', 'X系列', '经典隔热膜', 'K系列'], ['漆面保护膜', '第三代车衣', '旗舰级产品', '升级加厚', '高端入门', '哑光车衣', 'OCEAN系列'], ['更多产品', '4S渠道', '居家膜', '酷潮周边']] },
  { title: '案例中心', groups: [['案例中心', '案例分享', '产品介绍', '门店查询', '施工工艺', 'WOW贴膜体验']] },
  { title: '不凡门店', groups: [['不凡门店', '不凡勋章', '门店体验', '施工工艺']] },
  { title: '关于唯卡', groups: [['关于唯卡', '品牌介绍', '品牌故事', '新闻中心', '联系我们']] },
];
const stories = [
  { title: '唯卡漆面保护膜 OCEAN 系列，守护爱车宛若初见', date: '2026-06-01', image: 'hero.png', text: '从通勤出行到远途旅行，车身漆面始终面对道路环境的考验。唯卡漆面保护膜以精致的保护，陪伴每一段旅程。OCEAN 系列提供多种外观选择，让爱车展现属于自己的风格。' },
  { title: '汽车隔热膜选购指南：让每一次出行更舒适', date: '2026-05-21', image: 'news-window.png', text: '选择汽车窗膜时，可以重点了解可见光透过率、隔热表现、夜间视野与电子信号兼容性。前挡与侧后挡的使用场景各不相同，建议到店体验实物，并结合车辆配置与日常驾驶习惯选择。' },
  { title: '认识漆面保护膜：材质、工艺与日常养护', date: '2026-05-20', image: 'news-paint.png', text: '漆面保护膜覆盖于原车漆表面，为车身增加一道保护。贴膜前的清洁、裁膜与边角处理，共同影响最终效果。施工后请遵循产品养护说明，定期清洁并检查膜面状态。' },
];
const slides = [
  { image: 'hero.png', eyebrow: '2026 全新上市', title: '漆面保护膜', accent: 'OCEAN 系列', subtitle: '多款产品满足不同需求　守护爱车宛若初见', detail: 'OCEAN系列' },
  { image: 'paint.jpg', eyebrow: '唯卡 · 漆面保护膜', title: '精致的保护', accent: '不凡的选择', subtitle: '守护原车光彩　让每一程始终不凡', detail: '漆面保护膜' },
  { image: 'news-window.png', eyebrow: '唯卡 · 汽车窗膜', title: '隔热有道', accent: '舒适随行', subtitle: '清晰视野与舒适体验　一路从容向前', detail: '汽车窗膜' },
];
export default function Home() {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [cookie, setCookie] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  useEffect(() => {
    // Read browser-only consent after hydration to preserve identical server/client HTML.
    // oxlint-disable-next-line react/react-compiler
    try { setCookie(localStorage.getItem('weika-cookie') !== 'accepted'); } catch { setCookie(true); }
  }, []);
  useEffect(() => {
    if (paused || detail || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setSlide((s) => (s + 1) % slides.length), 6500);
    return () => clearInterval(timer);
  }, [paused, detail]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setActiveMenu(null); setMobileMenu(false); } };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, []);
  function open(title: string) {
    setActiveMenu(null); setMobileMenu(false);
    if (title === '新闻中心') document.getElementById('news')?.scrollIntoView({ behavior: 'smooth' });
    else setDetail(title);
  }
  function acceptCookies() { try { localStorage.setItem('weika-cookie', 'accepted'); } catch { /* Consent applies for this visit. */ } setCookie(false); }
  const story = stories.find((item) => item.title === detail);
  const service = detail && /查询|预约|登录|联系|门店体验|经销商/.test(detail);
  return <>
    <header className="site-header" onMouseLeave={() => setActiveMenu(null)}>
      <nav className="nav-inner" aria-label="主导航">
        {menus.slice(0, 2).map((menu) => <button key={menu.title} className={activeMenu === menu.title ? 'nav-item current' : 'nav-item'} aria-expanded={activeMenu === menu.title} onMouseEnter={() => setActiveMenu(menu.title)} onClick={() => setActiveMenu(activeMenu === menu.title ? null : menu.title)}>{menu.title}</button>)}
        <a className="brand" href="/" aria-label="唯卡首页" onMouseEnter={() => setActiveMenu(null)}><span className="brand-en">WEIKA</span><span className="brand-cn">唯卡</span></a>
        {menus.slice(2).map((menu) => <button key={menu.title} className={activeMenu === menu.title ? 'nav-item current' : 'nav-item'} aria-expanded={activeMenu === menu.title} onMouseEnter={() => setActiveMenu(menu.title)} onClick={() => setActiveMenu(activeMenu === menu.title ? null : menu.title)}>{menu.title}</button>)}
        <button className="mobile-toggle" aria-label={mobileMenu ? '关闭菜单' : '打开菜单'} aria-expanded={mobileMenu} onClick={() => setMobileMenu(!mobileMenu)}>{mobileMenu ? <X /> : <Menu />}</button>
      </nav>
      {activeMenu && <div className="mega-menu"><div className="mega-inner">{menus.find((menu) => menu.title === activeMenu)?.groups.map((group) => <div key={group[0]}><h2>{group[0]}</h2>{group.slice(1).map((item) => <button key={item} onClick={() => open(item)}>{item}<ChevronRight size={13} /></button>)}</div>)}<div className="menu-brand"><b>唯卡</b><span>为不凡而生</span></div></div></div>}
      {mobileMenu && <div className="mobile-panel">{menus.map((menu) => <details key={menu.title}><summary>{menu.title}</summary>{menu.groups.flatMap((g) => g.slice(1)).map((item) => <button key={item} onClick={() => open(item)}>{item}</button>)}</details>)}<button onClick={() => open('登录')}>会员登录</button></div>}
    </header>
    <main>
      <section className="hero" aria-label="唯卡产品轮播" aria-roledescription="轮播图">
        {slides.map((item, i) => { const Heading = i === 0 ? 'h1' : 'h2'; return <div key={item.title} className={`hero-slide slide-${i} ${i === slide ? 'active' : ''}`} aria-hidden={i !== slide} style={{ backgroundImage: `url('/assets/${item.image}')` }}><div className="hero-copy"><p className="hero-eyebrow">{item.eyebrow}</p><Heading>{item.title} <strong>{item.accent}</strong></Heading><p className="hero-subtitle">{item.subtitle}</p><button tabIndex={i === slide ? 0 : -1} className="hero-more" onClick={() => open(item.detail)}>探索唯卡 <ChevronRight size={16} /></button></div></div>; })}
        <button className="slide-arrow prev" aria-label="上一张" onClick={() => setSlide((slide + slides.length - 1) % slides.length)}><ChevronLeft /></button><button className="slide-arrow next" aria-label="下一张" onClick={() => setSlide((slide + 1) % slides.length)}><ChevronRight /></button>
        <div className="slide-dots">{slides.map((s, i) => <button key={s.title} aria-label={`切换到第${i + 1}张`} aria-current={i === slide} onClick={() => setSlide(i)} />)}<button className="pause" aria-label={paused ? '播放轮播' : '暂停轮播'} onClick={() => setPaused(!paused)}>{paused ? '▷' : 'Ⅱ'}</button></div>
      </section>
      <section className="services" aria-label="案例中心快捷入口">{[{ label: '案例分享', image: 'warranty.png', Icon: ShieldCheck }, { label: '产品介绍', image: 'booking.png', Icon: CalendarDays }, { label: '门店查询', image: 'stores.png', Icon: MapPin }].map(({ label, image, Icon }) => <button key={label} className="service-tile" onClick={() => open(label)}><img src={`/assets/${image}`} alt="" loading="lazy" width={640} height={409} /><span><Icon />{label}</span></button>)}</section>
      <button className="brand-film" onClick={() => open('唯卡品牌影片')} aria-label="观看唯卡品牌影片"><img src="/assets/video-poster.png" alt="唯卡品牌展示：黑色豪华轿跑" loading="lazy" width={1920} height={855} /></button>
      <section className="paint-section" id="paint"><div className="section-container align-right"><div className="product-copy"><h2>精致的保护 · 漆面保护膜</h2><hr /><p>伟大的品牌，总有成就不凡的力量。今天的唯卡，诠释出的是一种近乎不凡的气质，这样的气质又会成为超越品牌而存在的精神信仰。对于唯卡的消费者而言，唯卡是不凡身份的象征，而唯卡，也因为用户的不凡而更加不凡。</p><button className="more-button" onClick={() => open('漆面保护膜')}>了解更多</button></div></div></section>
      <section className="window-section" id="window"><div className="section-container"><div className="product-copy"><h2>智能光谱选择技术 · 汽车窗膜</h2><hr /><p>唯卡汽车隔热膜，关注每一次出行的舒适与清晰。以精致工艺守护车内空间，让阳光与风景，一路恰到好处。</p><button className="more-button" onClick={() => open('汽车窗膜')}>了解更多</button></div></div></section>
      <section className="news-section" id="news"><h2><span>NEW INFORMATION</span> 新闻资讯</h2><hr /><p>WEIKA 唯卡汽车膜，为您呈现最新产品介绍，热门活动。</p><button className="more-button" onClick={() => open('全部资讯')}>了解更多</button><div className="news-grid">{stories.map((item) => <article key={item.title}><button className="news-image" onClick={() => open(item.title)} aria-label={item.title}><img src={`/assets/${item.image}`} alt={item.title} loading="lazy" /><time dateTime={item.date}><b>{item.date.slice(8)}</b>{item.date.slice(0, 7)}</time></button><h3>{item.title}</h3><button className="more-button" onClick={() => open(item.title)}>了解更多</button></article>)}</div></section>
    </main>
    <footer><div className="footer-main"><div className="footer-company"><a className="footer-logo" href="/">WEIKA <span>唯卡</span></a><p>唯卡汽车膜 · 漆面保护膜 · 汽车窗膜</p><p>© 2026 WEIKA 唯卡。保留所有权利。</p><button onClick={() => open('联系我们')}>联系我们</button><span className="separator">|</span><button onClick={() => open('隐私政策')}>隐私政策</button><span className="separator">|</span><button onClick={() => open('常见问题')}>常见问题</button></div>{[['产品中心', '漆面保护膜', '汽车窗膜', '居家膜', '施工工艺'], ['案例中心', '案例分享', '产品介绍', '门店查询', '施工工艺'], ['关于唯卡', '品牌介绍', '品牌故事', '新闻中心', '联系我们']].map((group) => <div className="footer-links" key={group[0]}><h3>{group[0]}</h3>{group.slice(1).map((item) => <button key={item} onClick={() => open(item)}>{item}</button>)}</div>)}</div><div className="footer-bottom"><span>WEIKA · 唯卡</span><span>为不凡而生</span></div></footer>
    <aside className="quick-tools" aria-label="快捷工具"><button onClick={() => open('登录')} aria-label="会员登录"><UserRound size={21} /><span>登录</span></button><button onClick={() => open('零售店预约及查询')} aria-label="预约服务"><CalendarDays size={21} /><span>预约</span></button><button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="返回顶部"><ArrowUp size={22} /></button></aside>
    {cookie && <section className="cookie-notice" aria-label="Cookie 使用提示"><p>本网站使用「Cookies」暂存信息在访问者的计算机上。它将帮助提升网站访问并改善用户体验。请您访问本网站时同意放置「Cookies」。阅读隐私声明了解更多信息。</p><button onClick={acceptCookies}>同意</button><button className="privacy-link" onClick={() => open('隐私政策')}>隐私条款</button></section>}
    <Dialog open={!!detail} onOpenChange={(value) => { if (!value) setDetail(null); }}><DialogContent className="detail-dialog"><DialogTitle className="detail-title">{detail}</DialogTitle><DialogDescription>{service ? '唯卡客户服务' : 'WEIKA 唯卡 · 为不凡而生'}</DialogDescription>
      {story ? <div className="article-detail"><time>{story.date}</time><img src={`/assets/${story.image}`} alt={story.title} /><p>{story.text}</p></div>
      : detail === '全部资讯' ? <div className="article-list">{stories.map((s) => <button key={s.title} onClick={() => setDetail(s.title)}><time>{s.date}</time><span>{s.title}</span><ChevronRight size={18} /></button>)}</div>
      : detail === '唯卡品牌影片' ? <div className="article-detail"><p>唯卡品牌影片即将上线，敬请期待。</p><img src="/assets/paint.jpg" alt="唯卡汽车漆面保护展示" /></div>
      : service ? <div className="service-detail"><ShieldCheck size={42} /><p>{detail === '登录' ? '会员服务暂未开放。' : detail === '联系我们' ? '唯卡服务联系方式即将公布。' : '此项服务即将开放。'}</p><p>我们正在完善服务信息，敬请关注后续更新。</p><button className="more-button" onClick={() => setDetail(null)}>我知道了</button></div>
      : detail === '隐私政策' ? <div className="article-detail"><p>此页面仅在您的浏览器中保存 Cookie 提示的同意状态，不收集手机号、车牌或个人身份信息。当前预约、登录和质保查询尚未开放，不会向第三方发送您的个人数据。</p><p>您可以通过浏览器设置清除本地存储。正式服务上线后，将同步更新具体的隐私政策。</p></div>
      : detail === '常见问题' ? <div className="faq"><details open><summary>如何选择合适的汽车膜？</summary><p>结合驾驶习惯、车辆配置和外观偏好，了解产品的透光性、隔热表现及养护要求。</p></details><details><summary>贴膜后应该如何养护？</summary><p>请遵循所购产品的养护说明，施工后避免立即清洗，使用适合膜面的清洁用品。</p></details><details><summary>如何查询质保？</summary><p>唯卡质保查询服务即将开放。请妥善保留产品凭证和施工记录。</p></details></div>
      : <div className="article-detail"><img src={`/assets/${detail && /窗膜|隔热|新能源|VE|VP|X系列|K系列|居家/.test(detail) ? 'window.png' : 'paint.jpg'}`} alt="唯卡汽车膜产品展示" /><p>{detail && /品牌|不凡/.test(detail) ? '唯卡相信，每一种不凡都值得用心守护。从汽车窗膜到漆面保护膜，以专注的态度对待细节，让保护与美感相伴，让每一次出发更加从容。' : detail && /施工|体验/.test(detail) ? '从车辆检查、清洁去污到精细裁膜与边角贴合，关注每一道施工细节，呈现整洁、服帖的车身效果。' : '唯卡为不同车型与使用需求提供汽车膜选择，以精致的保护呈现爱车本色。产品规格、适配情况与养护要求，请以正式发布的产品资料为准。'}</p><button className="more-button" onClick={() => setDetail('零售店预约及查询')}>咨询产品</button></div>}
    </DialogContent></Dialog>
  </>;
}


