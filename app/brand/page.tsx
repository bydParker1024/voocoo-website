import { InnerPage } from '@/components/inner-page';
import { ResponsiveImage } from '@/components/responsive-image';
import { brand } from '@/content/site-data';
import { pageMetadata } from '@/content/metadata';
import { textStyle } from '@/content/typography';
export const metadata = pageMetadata('brand');
export default function BrandPage() {
  return (
    <InnerPage
      activeHref="/brand/"
      eyebrow={brand.subtitle}
      title={brand.title}
      description={brand.text}
      compact
    >
      <section className="inner-section">
        <div className="case-list brand-profile">
          {brand.image && (
            <ResponsiveImage
              src={brand.image}
              alt={brand.title}
              width={1200}
              height={600}
            />
          )}{' '}
          {brand.sections.map((s) => (
            <article
              className={`case-detail content-layout-${s.layout} ${s.image ? "" : "brand-text-section"}`}
              key={s.id}
            >
              {s.image && <ResponsiveImage
                src={s.image}
                alt={s.title}
                width={800}
                height={600}
              />}
              <div>
                <small style={textStyle(`brand.sections.${brand.sections.indexOf(s)}.eyebrow`, 12)}>{s.eyebrow}</small>
                <h2 style={textStyle(`brand.sections.${brand.sections.indexOf(s)}.title`, 38)}>{s.title}</h2>
                <p style={textStyle(`brand.sections.${brand.sections.indexOf(s)}.text`, 16)}>{s.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </InnerPage>
  );
}
