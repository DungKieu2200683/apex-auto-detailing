import { brandConfig } from '../lib/brandConfig';
import { trackEvent } from '../lib/analytics';

export default function FloatingContactWidget() {
  return <aside className="floating-contact" aria-label="Liên hệ nhanh">
    <a href={brandConfig.zaloHref} target="_blank" rel="noreferrer" onClick={() => trackEvent('contact_click', { method: 'zalo' })}>Zalo</a>
    <a href={brandConfig.phoneHref} onClick={() => trackEvent('contact_click', { method: 'phone' })}>Gọi ngay</a>
  </aside>;
}
