/* oxlint-disable next/no-img-element */
import { company } from '@/content/site-data';
export function ContactDetails() {
  return (
    <div className="contact-details">
      {[
        company.companyName,
        company.phone,
        company.email,
        company.address,
        company.wechat,
        company.icp,
      ]
        .filter(Boolean)
        .map((text, index) => (
          <p key={index}>{text === company.phone ? <a href={`tel:${text}`}>{text}</a> : text === company.email ? <a href={`mailto:${text}`}>{text}</a> : text}</p>
        ))}
      {company.qrcode && (
        <img
          src={company.qrcode}
          alt="微信公众号二维码"
          width={160}
          height={160}
        />
      )}
    </div>
  );
}
