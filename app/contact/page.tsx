import { InnerPage } from '@/components/inner-page';
import { ContactDetails } from '@/components/contact-details';
import { company } from '@/content/site-data';
import { pageMetadata } from '@/content/metadata';
export const metadata = pageMetadata('contact');
export default function ContactPage() {
  return (
    <InnerPage
      activeHref="/contact/"
      eyebrow="CONTACT"
      title="联系我们"
      description={company.description}
    >
      <section className="inner-section">
        <ContactDetails />
      </section>
    </InnerPage>
  );
}
