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
  if (target.location.pathname === '/thankyou.html' && !target.__srivariConversionSent) {
    target.__srivariConversionSent = true;
    target.gtag('event', 'conversion', { ...CONVERSION });
  }
}
