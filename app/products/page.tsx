import { InnerPage } from '@/components/inner-page';
import { ProductCatalog } from '@/components/product-catalog';
import { site } from '@/content/site-data';
import { pageMetadata } from '@/content/metadata';
export const metadata = pageMetadata('products');
export default function ProductsPage() {
  return (
    <InnerPage
      activeHref="/products/"
      {...site.pageHeroes.products}
      secondaryHero
    >
      <section className="inner-section" id="product-list">
        <ProductCatalog />
      </section>
    </InnerPage>
  );
}
