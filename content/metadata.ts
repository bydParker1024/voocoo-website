import type { Metadata } from 'next';
import { seo } from './site-data';
export function pageMetadata(page: keyof typeof seo): Metadata {
  const value = seo[page];
  return { title:value.title, description:value.description, alternates:{canonical:new URL(value.canonical || '/', 'https://www.wkcheyi.com').href}, openGraph:{type:'website',locale:'zh_CN',title:value.title,description:value.description,images:value.ogImage ? [value.ogImage] : []} };
}
