import { ArrowRight } from 'lucide-react';
import { InnerPage } from '@/components/inner-page';
import { ResponsiveImage } from '@/components/responsive-image';
import { products, brand } from '@/content/site-data';
import { pageMetadata } from '@/content/metadata';
import { textStyle } from '@/content/typography';
export const metadata = pageMetadata('products');
export default function ProductsPage() {
  return (
    <InnerPage
      activeHref="/products/"
      eyebrow="VooCoo PRODUCT SYSTEM"
      title={
        <>
          为每一程，
          <br />
          提供可靠保护
        </>
      }
      description="VooCoo 唯卡专注汽车漆面保护产品，针对不同使用环境与车辆需求提供多样化选择。"
    >
      <section className="inner-section" id="product-list">
        <div className="section-heading">
          <p>PRODUCT LIST</p>
          <h2>产品介绍</h2>
        </div>
        <div className="detail-grid">
          {products.map((product) => (
            <article className="detail-card" key={product.id}>
              <ResponsiveImage
                src={product.image}
                mobileSrc={product.mobileImage}
                alt={product.name}
                width={640}
                height={440}
              />
              <div>
                <small style={textStyle(`products.${products.indexOf(product)}.englishName`, 12)}>
                  {product.number} · {product.englishName}
                </small>
                <h3 style={textStyle(`products.${products.indexOf(product)}.name`, 25)}>{product.name}</h3>
                <p style={textStyle(`products.${products.indexOf(product)}.category`, 16)}>{product.category}</p>
                {product.subtitle && <p style={textStyle(`products.${products.indexOf(product)}.subtitle`, 16)}>{product.subtitle}</p>}
                <span style={textStyle(`products.${products.indexOf(product)}.description`, 14)}>{product.description}</span>
                {product.status === 'placeholder' && <b>产品资料待更新</b>}
                {product.detailContent && <p style={textStyle(`products.${products.indexOf(product)}.detailContent`, 16)}>{product.detailContent}</p>}
                {product.tags.length > 0 && <p>{product.tags.join(' · ')}</p>}
                {product.features.length > 0 && (
                  <ul>
                    {product.features.map((feature, index) => (
                      <li key={index}>{feature}</li>
                    ))}
                  </ul>
                )}
                {product.specs.length > 0 && (
                  <dl>
                    {product.specs.map((spec, index) => (
                      <div key={index}>
                        <dt>{spec.name}</dt>
                        <dd>{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {product.detailImages.map((src, index) => (
                  <ResponsiveImage
                    key={index}
                    src={src}
                    alt={product.name}
                    width={640}
                    height={440}
                  />
                ))}
                {product.status === 'placeholder' && (
                  <button className="text-link" disabled>
                    资料待更新 <ArrowRight size={16} />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="inner-section product-brand" id="brand" aria-labelledby="product-brand-title">
        <div className="product-brand-intro"><p className="product-brand-eyebrow">{brand.subtitle}</p><h2 id="product-brand-title" style={textStyle("brand.title", 38)}>{brand.title}</h2><p style={textStyle("brand.text", 16)}>{brand.text}</p></div>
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
