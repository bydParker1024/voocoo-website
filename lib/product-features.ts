import type { products as contentProducts } from '@/content/site-data';
const legacyHomeFeatures = (product: (typeof contentProducts)[number]) => [
  ['厚度', product.thickness],
  ['质保', product.warranty],
  ['涂层', product.coating],
  ['基材', product.material],
  ['胶水', product.adhesive],
]
  .filter(([, description]) => Boolean(description))
  .map(([title, description], index) => ({ id: `${product.id}-legacy-feature-${index}`, title, description }));
export const productHomeFeatures = (product: (typeof contentProducts)[number]) =>
  Array.isArray(product.homeFeatures) ? product.homeFeatures : legacyHomeFeatures(product);

