export const ADS_ID = 'AW-18615233400';
export const GTM_ID = 'GTM-PKZPFWBT';
export const CONVERSION = {
  send_to: 'AW-18615233400/o6mtCPnp1sUdEPjWt6xF',
  value: 1.0,
  currency: 'INR',
};

export function initializeTracking(target) {
  target.dataLayer ||= [];
  target.gtag ||= function () { target.dataLayer.push(arguments); };
  if (!target.__srivariGtmStarted) {
    target.__srivariGtmStarted = true;
    target.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  }
  if (!target.__srivariAdsStarted) {
    target.__srivariAdsStarted = true;
    target.gtag('js', new Date());
    target.gtag('config', ADS_ID);
  }
}

export function confirmSavedLead(target) {
  if (target.location.pathname !== '/thankyou.html') return Promise.resolve();
  // Share one request across Strict Mode effects. Never infer a save from the URL.
  target.__srivariConfirmation ||= (async () => {
    try {
      const response = await target.fetch('/api/leads/confirmation', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      });
      const result = response.ok ? await response.json() : null;
      if (result?.ok !== true || !/^[a-zA-Z0-9-]{16,80}$/.test(result.leadId || '')) return;
      initializeTracking(target);
      if (target.__srivariConversionSent) return;
      target.__srivariConversionSent = true;
      target.gtag('event', 'conversion', { ...CONVERSION, transaction_id: result.leadId });
    } catch { /* A blocked tracking confirmation must not break the page. */ }
  })();
  return target.__srivariConfirmation;
}
