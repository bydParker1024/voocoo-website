import type { SiteContent, Store } from './types';

export const site: SiteContent["site"] = {
  "brandChinese": "唯卡",
  "brandEnglish": "VooCoo",
  "navigation": [
    {
      "href": "/products/",
      "label": "产品介绍"
    },
    {
      "href": "/cases/",
      "label": "案例分享"
    },
    {
      "href": "/stores/",
      "label": "门店查询"
    },
    {
      "href": "/#brand",
      "label": "品牌介绍"
    }
  ],
  "logo": ""
};

export const company: SiteContent["company"] = {
  "companyName": "",
  "description": "",
  "address": "",
  "phone": "",
  "email": "",
  "wechat": "",
  "qrcode": "",
  "copyright": "© 2026 VooCoo 唯卡。保留所有权利。",
  "icp": "",
  "status": "placeholder"
};

export const home: SiteContent["home"] = {
  "heroSlides": [
    {
      "id": "ocean",
      "eyebrow": "VooCoo PAINT PROTECTION FILM",
      "title": "漆面保护膜",
      "highlight": "OCEAN 系列",
      "description": "多款产品满足不同需求　守护爱车宛若初见",
      "desktopImage": "/assets/hero.png",
      "mobileImage": "",
      "ctaPrimary": "探索产品",
      "ctaSecondary": "了解唯卡",
      "detail": "OCEAN系列",
      "status": "placeholder",
      "subtitle": "",
      "ctaPrimaryLink": "",
      "ctaSecondaryLink": ""
    },
    {
      "id": "protection",
      "eyebrow": "VooCoo PAINT PROTECTION FILM",
      "title": "精致的保护",
      "highlight": "不凡的选择",
      "description": "守护原车光彩　让每一程始终不凡",
      "desktopImage": "/assets/paint.jpg",
      "mobileImage": "",
      "ctaPrimary": "探索产品",
      "ctaSecondary": "了解唯卡",
      "detail": "漆面保护膜",
      "status": "placeholder",
      "subtitle": "",
      "ctaPrimaryLink": "",
      "ctaSecondaryLink": ""
    },
    {
      "id": "window",
      "eyebrow": "VooCoo WINDOW FILM",
      "title": "隔热有道",
      "highlight": "舒适随行",
      "description": "清晰视野与舒适体验　一路从容向前",
      "desktopImage": "/assets/news-window.png",
      "mobileImage": "",
      "ctaPrimary": "探索产品",
      "ctaSecondary": "了解唯卡",
      "detail": "汽车窗膜",
      "status": "placeholder",
      "subtitle": "",
      "ctaPrimaryLink": "",
      "ctaSecondaryLink": ""
    }
  ],
  "stories": [
    {
      "id": "ocean-story",
      "title": "案例资料待更新",
      "date": "",
      "image": "/assets/hero.png",
      "text": "案例资料待更新。正式案例图片、车型、施工门店与说明将在客户确认后替换。",
      "status": "placeholder"
    },
    {
      "id": "window-story",
      "title": "案例资料待更新",
      "date": "",
      "image": "/assets/news-window.png",
      "text": "案例资料待更新。正式案例图片、车型、施工门店与说明将在客户确认后替换。",
      "status": "placeholder"
    },
    {
      "id": "installation-story",
      "title": "案例资料待更新",
      "date": "",
      "image": "/assets/news-paint.png",
      "text": "案例资料待更新。正式案例图片、车型、施工门店与说明将在客户确认后替换。",
      "status": "placeholder"
    }
  ],
  "video": {
    "enabled": false,
    "title": "VooCoo 品牌影片",
    "description": "正式宣传视频待客户提供。",
    "poster": "/assets/content/home-video-poster.png",
    "src": "/assets/videos/home-brand-video.mp4",
    "type": "local",
    "status": "placeholder"
  },
  "sections": [
    {
      "id": "paint",
      "eyebrow": "VooCoo PPF",
      "title": "精致的保护，\n源于每一处细节。",
      "text": "伟大的品牌，总有成就不凡的力量。今天的唯卡，诠释出的是一种近乎不凡的气质。对于唯卡的消费者而言，唯卡是不凡身份的象征。",
      "image": "/assets/paint.jpg",
      "layout": "left",
      "status": "placeholder"
    },
    {
      "id": "window",
      "eyebrow": "WINDOW FILM",
      "title": "智能光谱选择技术，\n让舒适自然发生。",
      "text": "唯卡汽车隔热膜，关注每一次出行的舒适与清晰。以精致工艺守护车内空间，让阳光与风景，一路恰到好处。",
      "image": "/assets/window.png",
      "layout": "right",
      "status": "placeholder"
    }
  ]
};

export const products: SiteContent["products"] = [
  {
    "id": "ocean",
    "number": "01",
    "name": "OCEAN 系列",
    "englishName": "VooCoo PPF",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "面向日常车辆使用需求的漆面保护产品系列，兼顾外观表现与日常防护体验。",
    "image": "/assets/hero.png",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "placeholder",
    "detailImages": []
  },
  {
    "id": "series-02",
    "number": "02",
    "name": "产品资料待更新",
    "englishName": "VooCoo PPF SERIES 02",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "针对不同车辆与使用场景提供更多产品选择，具体型号及产品参数待客户正式资料确认。",
    "image": "/assets/paint.jpg",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "placeholder",
    "detailImages": []
  },
  {
    "id": "series-03",
    "number": "03",
    "name": "更多产品即将上线",
    "englishName": "VooCoo PPF SERIES 03",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "产品信息正在完善中，正式产品资料将在客户确认后更新。",
    "image": "/assets/window.png",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "placeholder",
    "detailImages": []
  }
];

export const cases: SiteContent["cases"] = [
  {
    "id": "daily",
    "title": "案例资料待更新",
    "subtitle": "VooCoo 漆面保护膜应用展示",
    "vehicle": "",
    "product": "",
    "store": "",
    "date": "",
    "cover": "/assets/hero.png",
    "gallery": [],
    "description": "不同驾驶环境会带来不同的漆面保护需求。本案例展示页面布局及信息呈现方式。",
    "status": "placeholder"
  },
  {
    "id": "performance",
    "title": "案例资料待更新",
    "subtitle": "VooCoo PPF 应用展示",
    "vehicle": "",
    "product": "",
    "store": "",
    "date": "",
    "cover": "/assets/news-window.png",
    "gallery": [],
    "description": "针对车身曲面及整体视觉效果，展示产品安装完成后的页面呈现形式。",
    "status": "placeholder"
  },
  {
    "id": "suv",
    "title": "案例资料待更新",
    "subtitle": "日常防护与整车视觉展示",
    "vehicle": "",
    "product": "",
    "store": "",
    "date": "",
    "cover": "/assets/news-paint.png",
    "gallery": [],
    "description": "当前为开发阶段内容占位，正式车辆、施工信息与图片由客户后续提供。",
    "status": "placeholder"
  }
];

export const stores: Store[] = [];

export const brand: SiteContent["brand"] = {
  "title": "保护，不止于表面。",
  "subtitle": "VooCoo · BEYOND THE SURFACE",
  "text": "唯卡相信，每一种不凡都值得用心守护。从汽车窗膜到漆面保护膜，以专注的态度对待细节，让保护与美感相伴。",
  "image": "/assets/paint.jpg",
  "sections": [],
  "status": "placeholder"
};

export const seo: SiteContent["seo"] = {
  "home": {
    "title": "VooCoo 唯卡｜汽车漆面保护膜",
    "description": "VooCoo 唯卡，探索汽车漆面保护膜、汽车窗膜及专业服务。精致的保护，为不凡而生。",
    "canonical": "/",
    "ogImage": ""
  },
  "products": {
    "title": "产品介绍｜VooCoo 唯卡",
    "description": "了解 VooCoo 唯卡汽车漆面保护产品的开发阶段产品信息。",
    "canonical": "/products/",
    "ogImage": ""
  },
  "cases": {
    "title": "案例分享｜VooCoo 唯卡",
    "description": "查看 VooCoo 唯卡汽车漆面保护膜应用案例页面。当前案例内容为开发阶段示例。",
    "canonical": "/cases/",
    "ogImage": ""
  },
  "stores": {
    "title": "门店查询｜VooCoo 唯卡",
    "description": "查询 VooCoo 唯卡门店信息。正式门店资料将在客户确认后更新。",
    "canonical": "/stores/",
    "ogImage": ""
  },
  "brand": {
    "title": "品牌介绍｜VooCoo 唯卡",
    "description": "",
    "canonical": "/brand/",
    "ogImage": ""
  },
  "contact": {
    "title": "联系我们｜VooCoo 唯卡",
    "description": "",
    "canonical": "/contact/",
    "ogImage": ""
  }
};
