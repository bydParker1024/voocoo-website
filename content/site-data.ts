import type { SiteContent, Store } from './types';

export const site: SiteContent["site"] = {
  "brandChinese": "唯卡",
  "brandEnglish": "VooCoo",
  "navigation": [
    {
      "href": "/",
      "label": "首页"
    },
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
    }
  ],
  "logo": "/assets/voocoo-official-logo.png",
  "textSizes": {},
  "pageHeroes": {
    "products": {
      "eyebrow": "PRODUCT LIST",
      "title": "产品介绍",
      "description": "为每一台车，选择恰当的保护。",
      "desktopHeroTextPositionY": 100,
      "mobileHeroTextPositionY": 100,
      "titleAlign": "center",
      "titlePositionX": 50,
      "descriptionAlign": "center",
      "descriptionPositionX": 50,
      "mobileTitleAlign": "left",
      "mobileTitlePositionX": 0,
      "mobileDescriptionAlign": "left",
      "mobileDescriptionPositionX": 0,
      "desktopHeroMinHeight": 420,
      "mobileHeroMinHeight": 360
    },
    "cases": {
      "eyebrow": "CASE STORIES",
      "title": "每一次施工，都有属于它的答案。",
      "description": "查看不同车型、产品与施工方案的真实案例。",
      "desktopHeroTextPositionY": 25,
      "mobileHeroTextPositionY": 100,
      "titleAlign": "left",
      "titlePositionX": 0,
      "descriptionAlign": "left",
      "descriptionPositionX": 0,
      "mobileTitleAlign": "left",
      "mobileTitlePositionX": 0,
      "mobileDescriptionAlign": "left",
      "mobileDescriptionPositionX": 0,
      "desktopHeroMinHeight": 420,
      "mobileHeroMinHeight": 360
    },
    "stores": {
      "eyebrow": "STORE LOCATOR",
      "title": "找到离您更近的唯卡服务门店。",
      "description": "查看门店地址与联系方式，选择适合您的施工服务点。",
      "desktopHeroTextPositionY": 100,
      "mobileHeroTextPositionY": 100,
      "titleAlign": "left",
      "titlePositionX": 0,
      "descriptionAlign": "left",
      "descriptionPositionX": 0,
      "mobileTitleAlign": "left",
      "mobileTitlePositionX": 0,
      "mobileDescriptionAlign": "left",
      "mobileDescriptionPositionX": 0,
      "desktopHeroMinHeight": 420,
      "mobileHeroMinHeight": 360
    }
  },
  "innerHeroHeights": {
    "products": 440,
    "cases": 440
  }
};

export const company: SiteContent["company"] = {
  "companyName": "杭州唯卡科技有限公司",
  "description": "杭州唯卡科技有限公司主营汽车隔热膜、隐形车衣、改色膜、居家隔热膜、防护防爆膜、定制改色膜等业务。公司配备专业团队和先进设备，在汽车贴膜、改装升级领域具有国内领先的技术实力。",
  "address": "浙江省杭州市拱墅区兴业街29号10幢202室",
  "phone": "18968329999",
  "email": "306329018@qq.com",
  "wechat": "",
  "qrcode": "",
  "qrCodes": [
    {
      "id": "qr-1",
      "title": "微信1",
      "description": "",
      "image": "/assets/content/company-qr-codes-0-image.png",
      "visible": true
    },
    {
      "id": "qr-3",
      "title": "店铺1",
      "description": "",
      "image": "/assets/content/company-qr-codes-2-image.png",
      "visible": true
    },
    {
      "id": "qr-4",
      "title": "公众号",
      "description": "",
      "image": "/assets/content/company-qr-codes-3-image.png",
      "visible": true
    }
  ],
  "copyright": "© 2026 杭州唯卡科技有限公司。保留所有权利。",
  "icp": "",
  "status": "published"
};

export const home: SiteContent["home"] = {
  "heroSlides": [
    {
      "id": "ocean",
      "eyebrow": "",
      "title": "",
      "highlight": "",
      "description": "\n",
      "desktopImage": "/assets/content/home-hero-slides-0-desktop-image.jpg",
      "mobileImage": "/assets/content/home-hero-slides-0-mobile-image.jpg",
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
      "eyebrow": "",
      "title": "",
      "highlight": "",
      "description": "\n",
      "desktopImage": "/assets/content/home-hero-slides-1-desktop-image.jpg",
      "mobileImage": "/assets/content/home-hero-slides-1-mobile-image.jpg",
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
      "eyebrow": "",
      "title": "",
      "highlight": "",
      "description": "",
      "desktopImage": "/assets/content/home-hero-slides-2-desktop-image.jpg",
      "mobileImage": "/assets/content/home-hero-slides-2-mobile-image.jpg",
      "ctaPrimary": "探索产品",
      "ctaSecondary": "了解唯卡",
      "detail": "汽车窗膜",
      "status": "placeholder",
      "subtitle": "",
      "ctaPrimaryLink": "",
      "ctaSecondaryLink": ""
    },
    {
      "id": "heroslides-1",
      "eyebrow": "",
      "title": "",
      "highlight": "",
      "subtitle": "",
      "description": "",
      "desktopImage": "/assets/content/home-hero-slides-3-desktop-image.jpg",
      "mobileImage": "",
      "ctaPrimary": "",
      "ctaSecondary": "",
      "ctaPrimaryLink": "",
      "ctaSecondaryLink": "",
      "detail": "",
      "status": "placeholder"
    },
    {
      "id": "heroslides-2",
      "eyebrow": "",
      "title": "",
      "highlight": "",
      "subtitle": "",
      "description": "",
      "desktopImage": "/assets/content/home-hero-slides-4-desktop-image.jpg",
      "mobileImage": "",
      "ctaPrimary": "",
      "ctaSecondary": "",
      "ctaPrimaryLink": "",
      "ctaSecondaryLink": "",
      "detail": "",
      "status": "placeholder"
    },
    {
      "id": "heroslides-3",
      "eyebrow": "",
      "title": "",
      "highlight": "",
      "subtitle": "",
      "description": "",
      "desktopImage": "/assets/content/home-hero-slides-5-desktop-image.jpg",
      "mobileImage": "",
      "ctaPrimary": "",
      "ctaSecondary": "",
      "ctaPrimaryLink": "",
      "ctaSecondaryLink": "",
      "detail": "",
      "status": "placeholder"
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
    "src": "",
    "type": "local",
    "status": "placeholder"
  },
  "productIntro": {
    "heroImage": "/assets/content/home-hero-slides-0-desktop-image.jpg",
    "heroMobileImage": "",
    "heroTitleLine1": "漆面之上",
    "heroTitleLine2": "更进一步",
    "heroSubtitle": "唯卡高性能漆面保护膜",
    "features": [
      {
        "bigChar": "高",
        "title": "高透亮泽",
        "english": "HIGH GLOSS"
      },
      {
        "bigChar": "耐",
        "title": "耐久防护",
        "english": "DURABLE PROTECTION"
      },
      {
        "bigChar": "自",
        "title": "自修复涂层",
        "english": "SELF-HEALING COATING"
      },
      {
        "bigChar": "精",
        "title": "精准贴合",
        "english": "PRECISION FIT"
      }
    ],
    "seriesImages": [
      {
        "series": "U",
        "image": "/assets/content/home-product-intro-series-images-0-image-2.png",
        "mobileImage": "",
        "text": "高透亮泽 · 长效防护",
        "highlights": [
          {
            "bigChar": "高",
            "title": "高透亮泽",
            "english": "HIGH GLOSS"
          },
          {
            "bigChar": "耐",
            "title": "耐久防护",
            "english": "DURABLE PROTECTION"
          },
          {
            "bigChar": "自",
            "title": "自修复涂层",
            "english": "SELF-HEALING COATING"
          },
          {
            "bigChar": "精",
            "title": "精准贴合",
            "english": "PRECISION FIT"
          }
        ]
      },
      {
        "series": "V",
        "image": "/assets/content/home-product-intro-series-images-1-image.png",
        "mobileImage": "",
        "text": "多规格选择 · 均衡防护",
        "highlights": [
          {
            "bigChar": "高",
            "title": "高透亮泽",
            "english": "HIGH GLOSS"
          },
          {
            "bigChar": "耐",
            "title": "耐久防护",
            "english": "DURABLE PROTECTION"
          },
          {
            "bigChar": "自",
            "title": "自修复涂层",
            "english": "SELF-HEALING COATING"
          },
          {
            "bigChar": "精",
            "title": "精准贴合",
            "english": "PRECISION FIT"
          }
        ]
      },
      {
        "series": "PC",
        "image": "/assets/content/home-product-intro-series-images-2-image.png",
        "mobileImage": "",
        "text": "旗舰性能 · 长效守护",
        "highlights": [
          {
            "bigChar": "高",
            "title": "高透亮泽",
            "english": "HIGH GLOSS"
          },
          {
            "bigChar": "耐",
            "title": "耐久防护",
            "english": "DURABLE PROTECTION"
          },
          {
            "bigChar": "自",
            "title": "自修复涂层",
            "english": "SELF-HEALING COATING"
          },
          {
            "bigChar": "精",
            "title": "精准贴合",
            "english": "PRECISION FIT"
          }
        ]
      },
      {
        "series": "S",
        "image": "/assets/content/home-product-intro-series-images-3-image.png",
        "mobileImage": "",
        "text": "视觉表达 · 漆面保护",
        "highlights": [
          {
            "bigChar": "高",
            "title": "高透亮泽",
            "english": "HIGH GLOSS"
          },
          {
            "bigChar": "耐",
            "title": "耐久防护",
            "english": "DURABLE PROTECTION"
          },
          {
            "bigChar": "自",
            "title": "自修复涂层",
            "english": "SELF-HEALING COATING"
          },
          {
            "bigChar": "精",
            "title": "精准贴合",
            "english": "PRECISION FIT"
          }
        ]
      }
    ]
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

export const productSeries: SiteContent["productSeries"] = [
  {
    "id": "u",
    "name": "U系列",
    "englishName": "U SERIES",
    "description": "均衡型隐形车衣，兼顾提亮、防护与耐久表现。",
    "enabled": true,
    "showOnHome": true
  },
  {
    "id": "v",
    "name": "V系列",
    "englishName": "V SERIES",
    "description": "多规格选择，满足不同防护需求。",
    "enabled": true,
    "showOnHome": true
  },
  {
    "id": "pc",
    "name": "PC系列",
    "englishName": "PC SERIES",
    "description": "旗舰级高性能车衣。",
    "enabled": true,
    "showOnHome": true
  },
  {
    "id": "s",
    "name": "S系列",
    "englishName": "S SERIES",
    "description": "漆面保护与视觉风格表达。",
    "enabled": true,
    "showOnHome": true
  }
];

export const carBrands: SiteContent["carBrands"] = [
  {
    "id": "mercedes-benz",
    "name": "奔驰"
  },
  {
    "id": "bmw",
    "name": "宝马"
  },
  {
    "id": "audi",
    "name": "奥迪"
  },
  {
    "id": "rolls-royce",
    "name": "劳斯莱斯"
  },
  {
    "id": "ferrari",
    "name": "法拉利"
  },
  {
    "id": "mclaren",
    "name": "迈凯伦"
  },
  {
    "id": "lamborghini",
    "name": "兰博基尼"
  },
  {
    "id": "aston-martin",
    "name": "阿斯顿马丁"
  },
  {
    "id": "porsche",
    "name": "保时捷"
  },
  {
    "id": "bentley",
    "name": "宾利"
  },
  {
    "id": "bugatti",
    "name": "布加迪"
  },
  {
    "id": "dodge",
    "name": "道奇"
  },
  {
    "id": "jeep",
    "name": "Jeep"
  },
  {
    "id": "jaguar",
    "name": "捷豹"
  },
  {
    "id": "genesis",
    "name": "捷尼赛斯"
  },
  {
    "id": "cadillac",
    "name": "凯迪拉克"
  },
  {
    "id": "lexus",
    "name": "雷克萨斯"
  },
  {
    "id": "land-rover",
    "name": "路虎"
  },
  {
    "id": "lotus",
    "name": "路特斯"
  },
  {
    "id": "maserati",
    "name": "玛莎拉蒂"
  },
  {
    "id": "tesla",
    "name": "特斯拉"
  },
  {
    "id": "nio",
    "name": "蔚来"
  },
  {
    "id": "li-auto",
    "name": "理想"
  },
  {
    "id": "xiaomi",
    "name": "小米"
  },
  {
    "id": "xpeng",
    "name": "小鹏"
  },
  {
    "id": "leapmotor",
    "name": "零跑"
  },
  {
    "id": "avatr",
    "name": "阿维塔"
  },
  {
    "id": "honda",
    "name": "本田"
  },
  {
    "id": "toyota",
    "name": "丰田"
  },
  {
    "id": "buick",
    "name": "别克"
  },
  {
    "id": "kia",
    "name": "起亚"
  },
  {
    "id": "byd",
    "name": "比亚迪"
  },
  {
    "id": "denza",
    "name": "腾势"
  },
  {
    "id": "wenjie",
    "name": "问界"
  },
  {
    "id": "xiangjie",
    "name": "享界"
  },
  {
    "id": "zunjie",
    "name": "尊界"
  },
  {
    "id": "shangjie",
    "name": "尚界"
  },
  {
    "id": "zhijie",
    "name": "智界"
  },
  {
    "id": "ford",
    "name": "福特"
  },
  {
    "id": "trumpchi",
    "name": "传祺"
  },
  {
    "id": "hiphi",
    "name": "高合"
  },
  {
    "id": "haval",
    "name": "哈弗"
  },
  {
    "id": "hongqi",
    "name": "红旗"
  },
  {
    "id": "geely",
    "name": "吉利"
  },
  {
    "id": "zeekr",
    "name": "极氪"
  },
  {
    "id": "lynk-co",
    "name": "领克"
  },
  {
    "id": "onvo",
    "name": "乐道"
  },
  {
    "id": "firefly",
    "name": "萤火虫"
  },
  {
    "id": "voyah",
    "name": "岚图"
  },
  {
    "id": "mazda",
    "name": "马自达"
  },
  {
    "id": "mg",
    "name": "名爵"
  },
  {
    "id": "mini",
    "name": "MINI"
  },
  {
    "id": "chery",
    "name": "奇瑞"
  },
  {
    "id": "nissan",
    "name": "日产"
  },
  {
    "id": "subaru",
    "name": "斯巴鲁"
  },
  {
    "id": "tank",
    "name": "坦克"
  },
  {
    "id": "wey",
    "name": "魏牌"
  },
  {
    "id": "hyundai",
    "name": "现代"
  },
  {
    "id": "chevrolet",
    "name": "雪佛兰"
  },
  {
    "id": "infiniti",
    "name": "英菲尼迪"
  },
  {
    "id": "im",
    "name": "智己"
  }
];

export const products: SiteContent["products"] = [
  {
    "id": "u85",
    "number": "01",
    "name": "U85",
    "englishName": "U SERIES",
    "series": "U",
    "seriesLabel": "U系列",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "均衡型隐形车衣，兼顾提亮、防护与耐久表现。",
    "image": "/assets/products/u85.png",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "published",
    "detailImages": [],
    "thickness": "8.5mil",
    "warranty": "10年",
    "material": "德国拜耳",
    "coating": "疏水涂层",
    "adhesive": ""
  },
  {
    "id": "v10",
    "number": "02",
    "name": "V10 Ultra",
    "englishName": "V SERIES",
    "series": "V",
    "seriesLabel": "V系列",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "轻量级高透保护，适配日常漆面防护需求。",
    "image": "/assets/products/v10.jpg",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "published",
    "detailImages": [],
    "thickness": "7.5mil",
    "warranty": "5年",
    "material": "万华聚氨酯 TPU 基膜",
    "coating": "嵌入式热修复亲水涂层",
    "adhesive": "车衣专用压敏胶",
    "homeFeatures": [
      {
        "id": "v10-legacy-feature-0",
        "title": "厚度",
        "description": "7.5mil"
      },
      {
        "id": "v10-legacy-feature-1",
        "title": "质保",
        "description": "5年"
      },
      {
        "id": "v10-legacy-feature-2",
        "title": "涂层",
        "description": "嵌入式热修复亲水涂层"
      },
      {
        "id": "v10-legacy-feature-3",
        "title": "基材",
        "description": "万华聚氨酯 TPU 基膜"
      },
      {
        "id": "v10-legacy-feature-4",
        "title": "胶水测试",
        "description": "没有胶水"
      },
      {
        "id": "v10-feature-6",
        "title": "测试2",
        "description": "123"
      }
    ]
  },
  {
    "id": "v100",
    "number": "03",
    "name": "V100 Ultra",
    "englishName": "V SERIES",
    "series": "V",
    "seriesLabel": "V系列",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "均衡规格的高透保护方案。",
    "image": "/assets/products/v100.jpg",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "published",
    "detailImages": [
      "/assets/content/products-2-detail-images-0.png"
    ],
    "thickness": "8.5mil",
    "warranty": "5年",
    "material": "万华聚氨酯 TPU 基膜",
    "coating": "嵌入式热修复亲水涂层",
    "adhesive": "车衣专用压敏胶"
  },
  {
    "id": "v200",
    "number": "04",
    "name": "V200 Ultra",
    "englishName": "V SERIES",
    "series": "V",
    "seriesLabel": "V系列",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "长效疏水疏油防护方案。",
    "image": "/assets/products/v200.jpg",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "published",
    "detailImages": [],
    "thickness": "8.5mil",
    "warranty": "10年",
    "material": "科思创 TPU 基膜",
    "coating": "疏水疏油涂层",
    "adhesive": "亚什兰胶水"
  },
  {
    "id": "v300",
    "number": "05",
    "name": "V300 Ultra",
    "englishName": "V SERIES",
    "series": "V",
    "seriesLabel": "V系列",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "高阶光学防护与超亮疏水表现。",
    "image": "/assets/products/v300.png",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "published",
    "detailImages": [],
    "thickness": "9.5mil",
    "warranty": "10年",
    "material": "科思创铸造级聚已内酯TPU基膜",
    "coating": "超亮疏水涂层",
    "adhesive": ""
  },
  {
    "id": "pc95",
    "number": "06",
    "name": "PC95 Ultra",
    "englishName": "PC SERIES",
    "series": "PC",
    "seriesLabel": "PC系列",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "旗舰级高性能车衣，更高规格防护与更长质保周期。",
    "image": "/assets/products/pc95.jpg",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "published",
    "detailImages": [],
    "thickness": "9.5mil",
    "warranty": "15年",
    "material": "万华聚碳酸酯 TPU 基膜",
    "coating": "纳米高分子疏水疏油涂层",
    "adhesive": ""
  },
  {
    "id": "s80",
    "number": "07",
    "name": "S80 Ultra",
    "englishName": "S SERIES",
    "series": "S",
    "seriesLabel": "S系列",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "兼顾漆面保护与视觉风格表达。",
    "image": "/assets/products/s80.jpg",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "published",
    "detailImages": [],
    "thickness": "8.5mil",
    "warranty": "7年",
    "material": "拜耳聚氨酯 TPU 基膜",
    "coating": "嵌入式热修复疏水涂层",
    "adhesive": "亚什兰压敏胶水"
  },
  {
    "id": "s70-gloss",
    "number": "08",
    "name": "S70 Ultra 亮黑",
    "englishName": "S SERIES",
    "series": "S",
    "seriesLabel": "S系列",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "亮黑视觉效果与漆面保护兼得。",
    "image": "/assets/products/s70-gloss-black.jpg",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "published",
    "detailImages": [],
    "thickness": "7.5mil",
    "warranty": "5年",
    "material": "拜耳聚氨酯 TPU 基膜",
    "coating": "嵌入式热修复疏水涂层",
    "adhesive": "亚什兰压敏胶水"
  },
  {
    "id": "s70-matte",
    "number": "09",
    "name": "S70 Ultra 哑光",
    "englishName": "S SERIES",
    "series": "S",
    "seriesLabel": "S系列",
    "subtitle": "",
    "category": "漆面保护膜",
    "description": "哑光质感与漆面保护兼得。",
    "image": "/assets/products/s70-matte.jpg",
    "mobileImage": "",
    "tags": [],
    "features": [],
    "specs": [],
    "detailContent": "",
    "status": "published",
    "detailImages": [],
    "thickness": "7.5mil",
    "warranty": "5年",
    "material": "拜耳聚氨酯 TPU 基膜",
    "coating": "嵌入式热修复疏水涂层",
    "adhesive": "亚什兰压敏胶水"
  }
];

export const cases: SiteContent["cases"] = [
  {
    "id": "daily",
    "title": "S70哑光",
    "vehicle": "极氪 007GT ",
    "product": "S70哑光",
    "productId": "s70-matte",
    "brandId": "zeekr",
    "model": "007GT",
    "date": "",
    "constructionDate": "2026.08",
    "description": "极氪 007GT  S70哑光",
    "images": [
      "/assets/content/cases-0-images-0.jpg",
      "/assets/content/cases-0-images-1.jpg",
      "/assets/content/cases-0-images-2.jpg",
      "/assets/content/cases-0-images-3.jpg",
      "/assets/content/cases-0-images-4.jpg",
      "/assets/content/cases-0-images-5.jpg",
      "/assets/content/cases-0-images-6.jpg",
      "/assets/content/cases-0-images-7.jpg",
      "/assets/content/cases-0-images-8.jpg"
    ],
    "previewImages": [],
    "visible": true,
    "status": "placeholder",
    "featured": false
  },
  {
    "id": "performance",
    "title": "v100",
    "vehicle": "领克 07GT",
    "product": "v100",
    "productId": "v100",
    "brandId": "lynk-co",
    "model": "07GT",
    "date": "",
    "constructionDate": "2026.08",
    "description": "针对车身曲面及整体视觉效果，展示产品安装完成后的页面呈现形式。",
    "images": [
      "/assets/content/case-2-1.jpg",
      "/assets/content/case-2-3.jpg",
      "/assets/content/case-2-5.jpg",
      "/assets/content/case-2-7.jpg",
      "/assets/content/case-2-9.jpg",
      "/assets/content/case-2-11.jpg",
      "/assets/content/case-2-13.jpg",
      "/assets/content/case-2-15.jpg",
      "/assets/content/case-2-17.jpg",
      "/assets/content/case-2-19.jpg",
      "/assets/content/case-2-21.jpg",
      "/assets/content/case-2-23.jpg"
    ],
    "previewImages": [],
    "visible": true,
    "status": "placeholder",
    "featured": false
  },
  {
    "id": "suv",
    "title": "v200",
    "vehicle": "尚界z7",
    "product": "v200",
    "productId": "v200",
    "brandId": "shangjie",
    "model": "Z7",
    "date": "",
    "constructionDate": "2026.08",
    "description": "当前为开发阶段内容占位，正式车辆、施工信息与图片由客户后续提供。",
    "images": [
      "/assets/content/case-3-1.jpg",
      "/assets/content/case-3-3.jpg",
      "/assets/content/case-3-5.jpg",
      "/assets/content/case-3-7.jpg",
      "/assets/content/case-3-9.jpg",
      "/assets/content/case-3-11.jpg",
      "/assets/content/case-3-13.jpg",
      "/assets/content/case-3-15.jpg",
      "/assets/content/case-3-17.jpg",
      "/assets/content/case-3-19.jpg"
    ],
    "previewImages": [],
    "visible": true,
    "status": "placeholder",
    "featured": false
  },
  {
    "id": "cases-1",
    "title": "U85",
    "vehicle": "特斯拉ModleY",
    "product": "U85",
    "productId": "u85",
    "brandId": "tesla",
    "model": "Model Y",
    "date": "",
    "constructionDate": "2026.08",
    "description": "",
    "images": [
      "/assets/content/case-4-1.jpg",
      "/assets/content/case-4-3.jpg",
      "/assets/content/case-4-5.jpg",
      "/assets/content/case-4-7.jpg",
      "/assets/content/case-4-9.jpg"
    ],
    "previewImages": [],
    "visible": true,
    "status": "placeholder",
    "featured": false
  },
  {
    "id": "cases-2",
    "title": "S80",
    "vehicle": "蔚来ES8",
    "product": "S80",
    "productId": "s80",
    "brandId": "nio",
    "model": "ES8",
    "date": "",
    "constructionDate": "2026.08",
    "description": "",
    "images": [
      "/assets/content/case-5-1.jpg",
      "/assets/content/case-5-3.jpg",
      "/assets/content/case-5-5.jpg",
      "/assets/content/case-5-7.jpg",
      "/assets/content/case-5-9.jpg",
      "/assets/content/case-5-11.jpg",
      "/assets/content/case-5-13.jpg",
      "/assets/content/case-5-15.jpg",
      "/assets/content/case-5-17.jpg",
      "/assets/content/case-5-19.jpg",
      "/assets/content/case-5-21.jpg"
    ],
    "previewImages": [],
    "visible": true,
    "status": "placeholder",
    "featured": false
  },
  {
    "id": "cases-3",
    "title": "V300",
    "vehicle": "蔚来ES9",
    "product": "V300",
    "productId": "v300",
    "brandId": "nio",
    "model": "ES9",
    "date": "",
    "constructionDate": "2026.08",
    "description": "",
    "images": [
      "/assets/content/case-6-1.jpg",
      "/assets/content/case-6-3.jpg",
      "/assets/content/case-6-5.jpg",
      "/assets/content/case-6-7.jpg",
      "/assets/content/case-6-9.jpg",
      "/assets/content/case-6-11.jpg",
      "/assets/content/case-6-13.jpg",
      "/assets/content/case-6-15.jpg",
      "/assets/content/case-6-17.jpg",
      "/assets/content/case-6-19.jpg",
      "/assets/content/case-6-21.jpg"
    ],
    "previewImages": [],
    "visible": true,
    "status": "placeholder",
    "featured": false
  },
  {
    "id": "cases-4",
    "title": "v10",
    "vehicle": "小米YU7GT",
    "product": "v10",
    "productId": "v10",
    "brandId": "xiaomi",
    "model": "YU7GT",
    "date": "",
    "constructionDate": "2026.08",
    "description": "",
    "images": [
      "/assets/content/case-7-1.jpg",
      "/assets/content/case-7-3.jpg",
      "/assets/content/case-7-5.jpg",
      "/assets/content/case-7-7.jpg",
      "/assets/content/case-7-9.jpg",
      "/assets/content/case-7-11.jpg",
      "/assets/content/case-7-13.jpg",
      "/assets/content/case-7-15.jpg"
    ],
    "previewImages": [],
    "visible": true,
    "status": "placeholder",
    "featured": false
  }
];

export const stores: Store[] = [
  {
    "id": "hangzhou-006",
    "province": "浙江省",
    "city": "杭州市",
    "name": "唯卡·3M汽车膜特约施工黑钻中心（黑钻臻选006店）",
    "address": "浙江省杭州市拱墅区石桥街道兴业街29号金通数字科技园区10幢101室",
    "phone": "18968329999",
    "email": "306329018@qq.com",
    "businessHours": "",
    "latitude": null,
    "longitude": null,
    "image": null,
    "status": "published"
  },
  {
    "id": "hangzhou-001",
    "province": "浙江省",
    "city": "杭州市",
    "name": "唯卡·3M汽车膜特约施工中心（黑钻臻选001店）",
    "address": "浙江省杭州市滨江区建业路中廊大厦一楼",
    "phone": "17718597794",
    "email": "843511052@qq.com",
    "businessHours": "",
    "latitude": null,
    "longitude": null,
    "image": null,
    "status": "published"
  }
];

export const brand: SiteContent["brand"] = {
  "title": "杭州唯卡科技有限公司",
  "subtitle": "ABOUT VooCoo · 关于唯卡",
  "text": "杭州唯卡科技有限公司主营汽车隔热膜、隐形车衣、改色膜、居家隔热膜、防护防爆膜、定制改色膜等业务。公司配备专业团队和先进设备，在汽车贴膜、改装升级领域具有国内领先的技术实力。",
  "image": "",
  "sections": [
    {
      "id": "network",
      "eyebrow": "SERVICE NETWORK",
      "title": "立足杭州，服务全国",
      "text": "唯卡科技总部位于杭州市拱墅区，业务遍布全国，主要集中在浙江地区，授权门店100多家。",
      "image": "",
      "layout": "left",
      "status": "published"
    },
    {
      "id": "team",
      "eyebrow": "TEAM & OPERATIONS",
      "title": "专业团队，助力门店线上转型",
      "text": "公司设有财务、人事、新媒体运营、设计、商务、销售、技术、仓储等部门及主播团队，打破传统代理模式。在实现自身新媒体运营销售的同时，帮扶授权门店打造抖音、美团、小红书、视频号等线上平台，推动门店转型升级，同步实现线上化销售模式。",
      "image": "",
      "layout": "left",
      "status": "published"
    },
    {
      "id": "brands",
      "eyebrow": "BRANDS & PARTNERS",
      "title": "品牌合作与自主发展",
      "text": "唯卡科技作为百年品牌3M汽车膜浙江省代理、纳科达NKD品牌浙江省代理，旗下自营品牌“唯卡”系列车衣也在市场上获得众多车企的认可及好评。",
      "image": "",
      "layout": "left",
      "status": "published"
    }
  ],
  "status": "published"
};

export const seo: SiteContent["seo"] = {
  "home": {
    "title": "VooCoo 唯卡｜汽车漆面保护膜",
    "description": "杭州唯卡科技有限公司主营汽车隔热膜、隐形车衣、改色膜、居家隔热膜、防护防爆膜、定制改色膜等业务。公司配备专业团队和先进设备，在汽车贴膜、改装升级领域具有国内领先的技术实力。",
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
    "description": "查询 VooCoo 唯卡杭州门店：拱墅黑钻臻选006店与滨江黑钻臻选001店的地址、电话和邮箱。",
    "canonical": "/stores/",
    "ogImage": ""
  },
  "brand": {
    "title": "品牌介绍｜VooCoo 唯卡",
    "description": "杭州唯卡科技有限公司主营汽车隔热膜、隐形车衣、改色膜、居家隔热膜、防护防爆膜、定制改色膜等业务。公司配备专业团队和先进设备，在汽车贴膜、改装升级领域具有国内领先的技术实力。",
    "canonical": "/brand/",
    "ogImage": ""
  },
  "contact": {
    "title": "联系我们｜VooCoo 唯卡",
    "description": "联系杭州唯卡科技有限公司，电话18968329999，邮箱306329018@qq.com。",
    "canonical": "/contact/",
    "ogImage": ""
  }
};
