export type ContentStatus = 'placeholder' | 'published';
export type Store = {
  id: string;
  province: string;
  city: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  businessHours: string;
  latitude: number | null;
  longitude: number | null;
  image: string | null;
  status: ContentStatus;
};
export type Seo = {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
};
export type Section = {
  id: string;
  eyebrow: string;
  title: string;
  text: string;
  image: string;
  layout: string;
  status: ContentStatus;
};
export type QrCode = { id: string; title: string; description: string; image: string; visible: boolean };
export type SiteContent = {
  site: {
    brandChinese: string;
    brandEnglish: string;
    logo: string;
    navigation: { href: string; label: string }[];
    textSizes: Record<string, number>;
    innerHeroHeights: { products: number; cases: number };
    pageHeroes: {
      products: HeroCopy;
      cases: HeroCopy;
      stores: HeroCopy;
    };
  };
  company: {
    companyName: string;
    description: string;
    address: string;
    phone: string;
    email: string;
    wechat: string;
    qrcode: string;
    qrCodes: QrCode[];
    copyright: string;
    icp: string;
    status: ContentStatus;
  };
  home: {
    heroSlides: {
      id: string;
      eyebrow: string;
      title: string;
      highlight: string;
      subtitle: string;
      description: string;
      desktopImage: string;
      desktopImageScale?: number;
      mobileImage: string;
      ctaPrimary: string;
      ctaSecondary: string;
      ctaPrimaryLink: string;
      ctaSecondaryLink: string;
      detail: string;
      status: ContentStatus;
    }[];
    stories: {
      id: string;
      title: string;
      date: string;
      image: string;
      text: string;
      status: ContentStatus;
    }[];
    video: { enabled: boolean; title: string; description: string; src: string; poster: string; type: 'local'; status: ContentStatus };
    productIntro: {
      heroImage: string;
      heroMobileImage: string;
      heroTitleLine1: string;
      heroTitleLine2: string;
      heroSubtitle: string;
      features: { bigChar: string; title: string; english: string }[];
      seriesImages: { series: string; image: string; mobileImage: string; text: string; highlights?: { bigChar: string; title: string; english: string }[] }[];
    };
    sections: Section[];
  };
  productSeries: {
    id: string;
    name: string;
    englishName: string;
    description: string;
    enabled: boolean;
    showOnHome: boolean;
  }[];
  carBrands: { id: string; name: string }[];
  products: {
    id: string;
    number: string;
    name: string;
    englishName: string;
    series: string;
    seriesLabel: string;
    subtitle: string;
    category: string;
    description: string;
    image: string;
    mobileImage: string;
    tags: string[];
    features: string[];
    /** 首页产品展示使用的可维护特点；缺省时由旧参数字段兼容生成。 */
    homeFeatures?: { id: string; title: string; description: string }[];
    specs: { name: string; value: string }[];
    detailImages: string[];
    detailContent: string;
    thickness: string;
    warranty: string;
    material: string;
    coating: string;
    adhesive: string;
    caseFilterEnabled?: boolean;
    status: ContentStatus;
  }[];
  cases: {
    id: string;
    title: string;
    vehicle: string;
    product: string;
    productId: string;
    brandId: string;
    model: string;
    date: string;
    constructionDate: string;
    description: string;
    images: string[];
    previewImages: string[];
    featured?: boolean;
    visible: boolean;
    status: ContentStatus;
  }[];
  stores: Store[];
  brand: {
    title: string;
    subtitle: string;
    text: string;
    image: string;
    sections: Section[];
    status: ContentStatus;
  };
  seo: {
    home: Seo;
    products: Seo;
    cases: Seo;
    stores: Seo;
    brand: Seo;
    contact: Seo;
  };
};
export type HeroCopy = {
  eyebrow: string;
  title: string;
  description: string;
  titleAlign: 'left' | 'center';
  titlePositionX: number;
  descriptionAlign: 'left' | 'center';
  descriptionPositionX: number;
  mobileTitleAlign: 'left' | 'center';
  mobileTitlePositionX: number;
  mobileDescriptionAlign: 'left' | 'center';
  mobileDescriptionPositionX: number;
  desktopHeroMinHeight?: number;
  mobileHeroMinHeight?: number;
  desktopHeroTextPositionY?: number;
  mobileHeroTextPositionY?: number;
};
