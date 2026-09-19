import { InnerPage } from '@/components/inner-page';
import { cases, products, carBrands } from '@/content/site-data';
import { pageMetadata } from '@/content/metadata';
import { CaseList } from '@/components/case-list';
export const metadata = pageMetadata('cases');
export default function CasesPage() {
  const visibleCases = cases.filter((item) => item.visible && item.images.length);
  return <InnerPage activeHref="/cases/" eyebrow="CASE STORIES" title={<>案例分享</>} description="每一辆车，都有属于自己的保护方式。当前案例内容为网站开发阶段示例，正式内容待客户提供。"><section className="inner-section"><CaseList cases={visibleCases} products={products.filter((product) => product.caseFilterEnabled !== false)} brands={carBrands} /></section></InnerPage>;
}
