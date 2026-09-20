import { InnerPage } from '@/components/inner-page';
import { cases, products, carBrands, site } from '@/content/site-data';
import { pageMetadata } from '@/content/metadata';
import { CaseList } from '@/components/case-list';
export const metadata = pageMetadata('cases');
export default function CasesPage() {
  const visibleCases = cases.filter((item) => item.visible && item.images.length);
  return <InnerPage activeHref="/cases/" {...site.pageHeroes.cases} secondaryHero><section className="inner-section"><CaseList cases={visibleCases} products={products.filter((product) => product.caseFilterEnabled !== false)} brands={carBrands} /></section></InnerPage>;
}
