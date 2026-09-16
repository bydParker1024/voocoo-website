import { InnerPage } from '@/components/inner-page';
import { ProductCatalog } from '@/components/product-catalog';
import { pageMetadata } from '@/content/metadata';
export const metadata = pageMetadata('products');
export default function ProductsPage() {
  return (
    <InnerPage
      activeHref="/products/"
      eyebrow="PRODUCT LIST"
      title={<>为每一台车，选择恰当的保护。</>}
      description="从日常防护到高性能视觉表达，唯卡四大产品系列以清晰的规格体系，帮助您找到适合爱车的漆面解决方案。"
    >
      <section className="inner-section" id="product-list">
        <ProductCatalog />
      </section>
    </InnerPage>
  );
}
