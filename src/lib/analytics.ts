export const trackEvent = (name: string, params: Record<string, unknown> = {}) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('apex:analytics', { detail: { name, ...params } }));
  const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
  gtag?.('event', name, params);
};

export const trackLead = (source: string) => trackEvent('generate_lead', { source });
