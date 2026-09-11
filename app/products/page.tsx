import { InnerPage } from '@/components/inner-page';
import { ProductCatalog } from '@/components/product-catalog';
import { pageMetadata } from '@/content/metadata';
export const metadata = pageMetadata('products');
export default function ProductsPage() {
  return (
    <InnerPage
      activeHref="/products/"
      eyebrow="PRODUCT LIST"
      title={<>产品介绍</>}
      description="唯卡隐形车衣覆盖 U、V、PC、S 四大系列，满足不同车辆、不同场景下的漆面防护与视觉表达需求。"
    >
      <section className="inner-section" id="product-list">
        <ProductCatalog />
      </section>
    </InnerPage>
  );
}
