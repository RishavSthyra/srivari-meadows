'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { villaPlans } from '../lib/villa-plans.mjs';
import styles from './VillaPlans.module.css';
import SiteIcon from './SiteIcon';

export default function VillaPlans() {
  const [selected, setSelected] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [open, setOpen] = useState(false);
  const [fitWidth, setFitWidth] = useState(0);
  const [indicator, setIndicator] = useState(null);
  const tabList = useRef(null);
  const dialog = useRef(null);
  const viewport = useRef(null);
  const planImage = useRef(null);
  const tabs = useRef([]);
  const villa = villaPlans[selected];

  useLayoutEffect(() => {
    // Measure only on selection or actual size changes, never on animation frames.
    const measure = () => {
      const tab = tabs.current[selected];
      if (!tab) return;
      const next = { x: tab.offsetLeft, y: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight };
      setIndicator(previous => previous && Object.keys(next).every(key => previous[key] === next[key]) ? previous : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(tabList.current);
    tabs.current.forEach(tab => observer.observe(tab));
    return () => observer.disconnect();
  }, [selected]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const observer = new ResizeObserver(fitPlan);
    observer.observe(viewport.current);
    fitPlan();
    return () => { observer.disconnect(); document.body.style.overflow = previous; };
  }, [open]);

  function fitPlan() {
    const image = planImage.current;
    const frame = viewport.current;
    if (!frame || !image?.naturalWidth) return;
    setFitWidth(Math.min(frame.clientWidth, frame.clientHeight * image.naturalWidth / image.naturalHeight));
  }

  function resetView() {
    setZoom(1);
    viewport.current?.scrollTo(0, 0);
  }

  function enlarge() {
    resetView();
    dialog.current.showModal();
    setOpen(true);
  }

  function navigate(event, index) {
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % villaPlans.length;
    if (event.key === 'ArrowLeft') next = (index + villaPlans.length - 1) % villaPlans.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = villaPlans.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    setSelected(next);
    tabs.current[next].focus();
  }

  return (
    <section id="floor-plans" className={styles.section} aria-labelledby="villa-plans-title">
      <div className={styles.wrap}>
        <header className={styles.header}>
          <h2 id="villa-plans-title">Floor plans</h2>
        </header>

        <div ref={tabList} className={styles.tabs} data-indicator-ready={Boolean(indicator)} role="tablist" aria-label="Choose your villa">
          {indicator && <span className={styles.tabIndicator} data-tab-indicator="" aria-hidden="true"
            style={{ transform: `translate3d(${indicator.x}px, ${indicator.y}px, 0)`, width: indicator.width, height: indicator.height }} />}
          {villaPlans.map((item, index) => (
            <button key={item.id} ref={node => { tabs.current[index] = node; }}
              id={`villa-tab-${item.id}`} type="button" role="tab"
              aria-selected={index === selected} aria-controls="villa-plan-panel"
              tabIndex={index === selected ? 0 : -1}
              onClick={() => setSelected(index)} onKeyDown={event => navigate(event, index)}>
              {item.name}
            </button>
          ))}
        </div>

        <div id="villa-plan-panel" role="tabpanel" aria-labelledby={`villa-tab-${villa.id}`} tabIndex={0} className={styles.card}>
          <div className={styles.details}>
            <dl className={styles.specs}>
              <div><dt>Plot</dt><dd>{villa.plot} sq.yd.</dd></div>
              <div><dt>Built-up</dt><dd>{villa.area} sq.ft.</dd></div>
              <div><dt>Facing</dt><dd>{villa.facing}</dd></div>
            </dl>
            <button className={styles.enlarge} type="button" onClick={enlarge}>Enlarge plan <SiteIcon name="arrow-up-right" /></button>
          </div>

          <div className={styles.preview}>
            <button type="button" className={styles.imageButton} onClick={enlarge} aria-label={`Open ${villa.name} plan viewer`}>
              <img src={villa.image.replace('.avif', '-1800.avif')}
                srcSet={`${villa.image.replace('.avif', '-900.avif')} 900w, ${villa.image.replace('.avif', '-1800.avif')} 1800w, ${villa.image} ${villa.width}w`}
                sizes="(max-width: 700px) calc(100vw - 40px), (max-width: 1364px) 88vw, 1200px"
                alt={`${villa.name} floor plan, ${villa.plot} sq.yd., ${villa.area} sq.ft.`}
                width={villa.width} height={villa.height} loading="lazy" decoding="async" />
            </button>
          </div>
        </div>
      </div>

      <dialog ref={dialog} className={styles.dialog} aria-labelledby="plan-viewer-title"
        onClose={() => setOpen(false)} onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
        <div className={styles.dialogContent}>
          <header className={styles.dialogHeader}>
            <div><h3 id="plan-viewer-title">{villa.name}</h3><p>{villa.plot} sq.yd. · {villa.area} sq.ft. · {villa.facing} facing</p></div>
            <div className={styles.toolbar} role="group" aria-label="Plan zoom">
              <button type="button" disabled={zoom <= 1} onClick={() => setZoom(z => Math.max(1, z - .5))} aria-label="Zoom out"><SiteIcon name="minus" /></button>
              <output aria-live="polite">{Math.round(zoom * 100)}%</output>
              <button type="button" disabled={zoom >= 3} onClick={() => setZoom(z => Math.min(3, z + .5))} aria-label="Zoom in"><SiteIcon name="plus" /></button>
              <button type="button" onClick={resetView} aria-label="Reset zoom to fit">Fit</button>
            </div>
            <button className={styles.close} type="button" onClick={() => dialog.current.close()} aria-label="Close plan viewer" autoFocus><SiteIcon name="close" /></button>
          </header>
          <div ref={viewport} className={styles.viewport} tabIndex={0} aria-label="Floor plan image. Scroll to explore when zoomed.">
            <div className={styles.imageCanvas}>
              {open && <img ref={planImage} onLoad={fitPlan} src={villa.image} alt={`${villa.name}: ground, first and second floor plans`} width={villa.width} height={villa.height} decoding="async" style={{ width: fitWidth ? `${fitWidth * zoom}px` : '100%' }} />}
            </div>
          </div>
        </div>
      </dialog>
    </section>
  );
}
