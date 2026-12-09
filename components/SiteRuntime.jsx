'use client';

import { useEffect } from 'react';
import scripts from '../lib/page-scripts.json';

function load(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Unable to load ${src}`));
    document.body.appendChild(script);
  });
}

export default function SiteRuntime({ page }) {
  useEffect(() => {
    if (window.__srivariRuntime) return;
    window.__srivariRuntime = (async () => {
      for (const src of scripts[page]) await load(src);
      if (window.jQuery) await new Promise(resolve => window.jQuery(() => setTimeout(resolve, 0)));
      await document.fonts.ready;
      window.AOS?.refresh();
      window.__srivariReady = true;
    })().catch(error => console.error('Site initialization failed', error));
  }, [page]);
  return null;
}
