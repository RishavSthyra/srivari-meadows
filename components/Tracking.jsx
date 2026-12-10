'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { ADS_ID, GTM_ID, initializeTracking, confirmSavedLead } from '../lib/tracking.mjs';

export default function Tracking() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    initializeTracking(window);
    confirmSavedLead(window);
    setReady(true);
  }, []);
  if (!ready) return null;
  return <>
    <Script id="srivari-google-ads" src={`https://www.googletagmanager.com/gtag/js?id=${ADS_ID}`} strategy="afterInteractive" />
    <Script id="srivari-google-tag-manager" src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} strategy="afterInteractive" />
  </>;
}
