export type ContentStatus = 'placeholder' | 'published';

export const site = { brandChinese: '唯卡', brandEnglish: 'VooCoo', navigation: [{ href: '/products/', label: '产品介绍' }, { href: '/cases/', label: '案例分享' }, { href: '/stores/', label: '门店查询' }, { href: '/#brand', label: '品牌介绍' }], seo: { title: 'VooCoo 唯卡｜汽车漆面保护膜', description: 'VooCoo 唯卡，探索汽车漆面保护膜、汽车窗膜及专业服务。精致的保护，为不凡而生。' } } as const;
export const company = { companyName: '', description: '', address: '', phone: '', email: '', wechat: '', qrcode: '', copyright: '© 2026 VooCoo 唯卡。保留所有权利。', icp: '', status: 'placeholder' as ContentStatus };
export const home = {
  heroSlides: [
    { id: 'ocean', eyebrow: 'VooCoo PAINT PROTECTION FILM', title: '漆面保护膜', highlight: 'OCEAN 系列', description: '多款产品满足不同需求　守护爱车宛若初见', desktopImage: '/assets/hero.png', mobileImage: '', ctaPrimary: '探索产品', ctaSecondary: '了解唯卡', detail: 'OCEAN系列', status: 'placeholder' as ContentStatus },
    { id: 'protection', eyebrow: 'VooCoo PAINT PROTECTION FILM', title: '精致的保护', highlight: '不凡的选择', description: '守护原车光彩　让每一程始终不凡', desktopImage: '/assets/paint.jpg', mobileImage: '', ctaPrimary: '探索产品', ctaSecondary: '了解唯卡', detail: '漆面保护膜', status: 'placeholder' as ContentStatus },
    { id: 'window', eyebrow: 'VooCoo WINDOW FILM', title: '隔热有道', highlight: '舒适随行', description: '清晰视野与舒适体验　一路从容向前', desktopImage: '/assets/news-window.png', mobileImage: '', ctaPrimary: '探索产品', ctaSecondary: '了解唯卡', detail: '汽车窗膜', status: 'placeholder' as ContentStatus },
  ],
  stories: [
    { id: 'ocean-story', title: '案例资料待更新', date: '', image: '/assets/hero.png', text: '案例资料待更新。正式案例图片、车型、施工门店与说明将在客户确认后替换。', status: 'placeholder' as ContentStatus },
    { id: 'window-story', title: '案例资料待更新', date: '', image: '/assets/news-window.png', text: '案例资料待更新。正式案例图片、车型、施工门店与说明将在客户确认后替换。', status: 'placeholder' as ContentStatus },
    { id: 'installation-story', title: '案例资料待更新', date: '', image: '/assets/news-paint.png', text: '案例资料待更新。正式案例图片、车型、施工门店与说明将在客户确认后替换。', status: 'placeholder' as ContentStatus },
  ],
  video: { poster: '/assets/video-poster.png', src: '', status: 'placeholder' as ContentStatus },
};
export const products = [
  { id: 'ocean', number: '01', name: 'OCEAN 系列', englishName: 'VooCoo PPF', subtitle: '', category: '漆面保护膜', description: '面向日常车辆使用需求的漆面保护产品系列，兼顾外观表现与日常防护体验。', image: '/assets/hero.png', mobileImage: '', tags: [], features: [], specs: [], detailContent: '', status: 'placeholder' as ContentStatus },
  { id: 'series-02', number: '02', name: '产品资料待更新', englishName: 'VooCoo PPF SERIES 02', subtitle: '', category: '漆面保护膜', description: '针对不同车辆与使用场景提供更多产品选择，具体型号及产品参数待客户正式资料确认。', image: '/assets/paint.jpg', mobileImage: '', tags: [], features: [], specs: [], detailContent: '', status: 'placeholder' as ContentStatus },
  { id: 'series-03', number: '03', name: '更多产品即将上线', englishName: 'VooCoo PPF SERIES 03', subtitle: '', category: '漆面保护膜', description: '产品信息正在完善中，正式产品资料将在客户确认后更新。', image: '/assets/window.png', mobileImage: '', tags: [], features: [], specs: [], detailContent: '', status: 'placeholder' as ContentStatus },
];
export const cases = [
  { id: 'daily', title: '案例资料待更新', subtitle: 'VooCoo 漆面保护膜应用展示', vehicle: '', product: '', store: '', date: '', cover: '/assets/hero.png', gallery: [], description: '不同驾驶环境会带来不同的漆面保护需求。本案例展示页面布局及信息呈现方式。', status: 'placeholder' as ContentStatus },
  { id: 'performance', title: '案例资料待更新', subtitle: 'VooCoo PPF 应用展示', vehicle: '', product: '', store: '', date: '', cover: '/assets/news-window.png', gallery: [], description: '针对车身曲面及整体视觉效果，展示产品安装完成后的页面呈现形式。', status: 'placeholder' as ContentStatus },
  { id: 'suv', title: '案例资料待更新', subtitle: '日常防护与整车视觉展示', vehicle: '', product: '', store: '', date: '', cover: '/assets/news-paint.png', gallery: [], description: '当前为开发阶段内容占位，正式车辆、施工信息与图片由客户后续提供。', status: 'placeholder' as ContentStatus },
];
export type Store = { id: string; province: string; city: string; name: string; address: string; phone: string; businessHours: string; latitude: number | null; longitude: number | null; image: string | null; status: ContentStatus; };
export const stores: Store[] = [];
