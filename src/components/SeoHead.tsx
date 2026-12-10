import { useEffect } from 'react';
import { brandConfig } from '../lib/brandConfig';
import { faqs } from '../lib/landingContent';

type Props = { title?: string; description?: string; canonicalPath?: string; noIndex?: boolean };
export default function SeoHead({ title = brandConfig.name, description = brandConfig.slogan, canonicalPath = '/', noIndex = false }: Props) {
  useEffect(() => {
    document.title = title;
    const canonical = `${brandConfig.siteUrl}${canonicalPath}`;
    const upsert = (name: string, content: string, property = false) => {
      const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`;
      let node = document.head.querySelector<HTMLMetaElement>(selector);
      if (!node) { node = document.createElement('meta'); property ? node.setAttribute('property', name) : node.setAttribute('name', name); document.head.appendChild(node); }
      node.content = content;
    };
    upsert('description', description); upsert('robots', noIndex ? 'noindex,nofollow' : 'index,follow');
    upsert('og:title', title, true); upsert('og:description', description, true); upsert('og:image', brandConfig.socialImage, true); upsert('og:url', canonical, true);
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); } link.href = canonical;
    const jsonLd = canonicalPath === '/' ? [{ '@context': 'https://schema.org', '@type': 'LocalBusiness', name: brandConfig.name, description, telephone: brandConfig.phone, email: brandConfig.email, address: { '@type': 'PostalAddress', streetAddress: brandConfig.address, addressLocality: 'Quận 7', addressRegion: 'TP.HCM', addressCountry: 'VN' }, openingHours: 'Mo-Su 08:00-19:30', url: brandConfig.siteUrl }, { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) }] : [];
    let script = document.head.querySelector<HTMLScriptElement>('script[data-apex-jsonld]');
    if (!script) { script = document.createElement('script'); script.type = 'application/ld+json'; script.dataset.apexJsonld = 'true'; document.head.appendChild(script); } script.textContent = JSON.stringify(jsonLd);
  }, [title, description, canonicalPath, noIndex]);
  return null;
}
