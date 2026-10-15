import { InnerPage } from '@/components/inner-page';
import { products, carBrands, site } from '@/content/site-data';
import { caseSummaries } from '@/content/case-summaries';
import { pageMetadata } from '@/content/metadata';
import { CaseList } from '@/components/case-list';
export const metadata = pageMetadata('cases');
export default function CasesPage() {
  const visibleCases = caseSummaries.filter((item) => item.visible && item.coverImage).map(({ id, title, vehicle, productId, brandId, constructionDate, coverImage, previewImages, photoCount }) => ({ id, title, vehicle, productId, brandId, constructionDate, coverImage, previewImages, photoCount }));
  return <InnerPage activeHref="/cases/" {...site.pageHeroes.cases} secondaryHero><section className="inner-section"><CaseList cases={visibleCases} products={products.filter((product) => product.caseFilterEnabled !== false).map(({ id, name }) => ({ id, name }))} brands={carBrands} /></section></InnerPage>;
}
