export const products = [
  { id: 'ocean', number: '01', name: 'OCEAN 系列', englishName: 'VooCoo PPF', category: '漆面保护膜', description: '面向日常车辆使用需求的漆面保护产品系列，兼顾外观表现与日常防护体验。', image: '/assets/hero.png', tag: '产品资料待更新' },
  { id: 'series-02', number: '02', name: '产品资料待更新', englishName: 'VooCoo PPF SERIES 02', category: '漆面保护膜', description: '针对不同车辆与使用场景提供更多产品选择，具体型号及产品参数待客户正式资料确认。', image: '/assets/paint.jpg', tag: '开发阶段占位' },
  { id: 'series-03', number: '03', name: '更多产品即将上线', englishName: 'VooCoo PPF SERIES 03', category: '漆面保护膜', description: '产品信息正在完善中，正式产品资料将在客户确认后更新。', image: '/assets/window.png', tag: '开发阶段占位' },
];

export const cases = [
  { id: 'daily', title: '城市日常用车', subtitle: 'VooCoo 漆面保护膜应用案例', description: '不同驾驶环境会带来不同的漆面保护需求。本案例展示页面布局及信息呈现方式。', image: '/assets/hero.png', category: '示例案例' },
  { id: 'performance', title: '高性能车型', subtitle: 'VooCoo PPF 应用展示', description: '针对车身曲面及整体视觉效果，展示产品安装完成后的页面呈现形式。', image: '/assets/news-window.png', category: '示例案例' },
  { id: 'suv', title: 'SUV 应用案例', subtitle: '日常防护与整车视觉展示', description: '当前为开发阶段内容占位，正式车辆、施工信息与图片由客户后续提供。', image: '/assets/news-paint.png', category: '示例案例' },
];

export type Store = { id: string; province: string; city: string; name: string; address: string; phone: string; businessHours: string; latitude: number | null; longitude: number | null; image: string | null; };
export const stores: Store[] = [];
