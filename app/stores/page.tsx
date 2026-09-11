/* oxlint-disable next/no-html-link-for-pages */
import { MapPin, Phone, Mail, ArrowUpRight } from 'lucide-react';
import { InnerPage } from '@/components/inner-page';
import { company, stores } from '@/content/site-data';
import { textStyle } from '@/content/typography';

export default function StoresPage() {
  return (
    <InnerPage activeHref="/stores/" eyebrow="VISIT VooCoo · 杭州" title="到店咨询，联系唯卡" description="欢迎联系杭州唯卡，了解汽车膜产品、施工服务与品牌合作。" compact>
      <section className="inner-section visit-section">
        {stores.map((store, index) => (
          <article className="visit-card" key={store.id}>
            <div className="visit-location">
              <span className="visit-eyebrow">{store.province} · {store.city}</span>
              <h2 style={textStyle(`stores.${index}.name`, 32)}>{store.name}</h2>
              <div className="visit-address"><MapPin size={24} aria-hidden="true" /><div><span>门店地址</span><p style={textStyle(`stores.${index}.address`, 20)}>{store.address}</p></div></div>
              <a className="button button-brand" href={`https://www.amap.com/search?query=${encodeURIComponent(store.address)}`} target="_blank" rel="noopener noreferrer">在高德地图中查找 <ArrowUpRight size={18} /></a>
            </div>
            <div className="visit-contact">
              <span className="visit-eyebrow">CONTACT · 联系方式</span>
              {store.phone && <a className="visit-contact-item" href={`tel:${store.phone}`}><Phone size={22} aria-hidden="true" /><div><span>电话咨询</span><strong style={textStyle(`stores.${index}.phone`, 28)}>{store.phone}</strong></div><ArrowUpRight size={18} /></a>}
              {company.email && <a className="visit-contact-item" href={`mailto:${company.email}`}><Mail size={22} aria-hidden="true" /><div><span>电子邮箱</span><strong>{company.email}</strong></div><ArrowUpRight size={18} /></a>}
              {store.businessHours && <p>营业时间：{store.businessHours}</p>}
              <p className="visit-note">到访前建议电话联系，方便沟通您的需求与到店安排。</p>
            </div>
          </article>
        ))}
      </section>
    </InnerPage>
  );
}
