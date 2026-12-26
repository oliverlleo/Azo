// Motion das páginas de Serviços da AZO (logo vetorial sem-loop + revelação ao rolar).
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inVisualEditor = new URLSearchParams(location.search).has('ve3') ||
    Boolean(document.documentElement.dataset.azoPreviewPage);

  // Revelação suave de seções e etapas (imediata no editor visual ou reduced-motion).
  const rises = [...document.querySelectorAll('[data-rise]')];
  if (rises.length) {
    if (reduceMotion || inVisualEditor || !('IntersectionObserver' in window)) {
      rises.forEach(el => el.classList.add('arrived'));
    } else {
      const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('arrived');
          io.unobserve(entry.target);
        });
      }, { threshold: 0.04, rootMargin: '0px 0px 80px 0px' });
      rises.forEach(el => io.observe(el));
    }
  }

  // Logo vetorial animado AZO (Encaixe Arquitetônico — sem loop: monta 1x e permanece fixo).
  const svgEl = document.getElementById('azo-logo-motion');
  if (!svgEl) return;

  const GEOM = {
    cx: 125.134,
    cy: 117.822,
    topPoly: '24.074,21.027 200.19,21.027 192.93,29.424 24.074,29.424',
    diagPoly: '188.87,21.027 200.19,21.027 35.89,210.973 24.57,210.973',
    botPoly: '31.45,203.018 199.973,203.018 199.973,210.973 24.57,210.973',
    pillarPoly: '24.074,39.44 32.667,46.75 32.667,183.093 24.074,183.093',
    armPoly: '24.074,39.44 96.95,101.46 91.37,107.87 24.074,50.60',
    arcPath: 'M 165.517 54.567 A 75.047 75.047 0 1 1 68.354 166.894 L 74.004 160.369 A 66.517 66.517 0 1 0 159.869 61.095 Z',
    rightOfDiagClip: '194.53,21.027 224,21.027 224,232 30.23,210.973',
    outerZBoxClip: '24.074,21.027 200.19,21.027 200.19,210.973 24.074,210.973'
  };

  function cubicBezier(p1x, p1y, p2x, p2y) {
    const cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
    const cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
    const sampleX = t => ((ax * t + bx) * t + cx) * t;
    const sampleY = t => ((ay * t + by) * t + cy) * t;
    const sampleDX = t => (3 * ax * t + 2 * bx) * t + cx;
    return x => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const dx = sampleX(t) - x;
        if (Math.abs(dx) < 1e-6) break;
        const d = sampleDX(t);
        if (Math.abs(d) < 1e-6) break;
        t -= dx / d;
      }
      return sampleY(Math.max(0, Math.min(1, t)));
    };
  }

  const easeOut = cubicBezier(0.22, 1.0, 0.36, 1.0);
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const sub = (p, a, b) => clamp((p - a) / (b - a), 0, 1);

  function buildEncaixe(p) {
    if (p <= 0.0001) return '';
    const uDiag = easeOut(sub(p, 0.00, 0.44));
    const uTop = easeOut(sub(p, 0.14, 0.58));
    const uBot = easeOut(sub(p, 0.21, 0.65));
    const uPillar = easeOut(sub(p, 0.34, 0.75));
    const uArm = easeOut(sub(p, 0.54, 0.89));
    const uArc = easeOut(sub(p, 0.48, 1.00));

    const dTx = ((1 - uDiag) * 176.5).toFixed(2);
    const dTy = (-(1 - uDiag) * 190.9).toFixed(2);
    const topTx = ((1 - uTop) * 178.0).toFixed(2);
    const botTx = (-(1 - uBot) * 178.0).toFixed(2);
    const pilTy = ((1 - uPillar) * 145.0).toFixed(2);
    const armTx = (-(1 - uArm) * 74.0).toFixed(2);
    const armTy = (-(1 - uArm) * 63.0).toFixed(2);
    const arcRot = (-(1 - uArc) * 204.0).toFixed(2);

    return `
      <defs>
        <clipPath id="azoSvcCZ"><polygon points="${GEOM.outerZBoxClip}"/></clipPath>
        <clipPath id="azoSvcCT"><polygon points="${GEOM.topPoly}"/></clipPath>
        <clipPath id="azoSvcCB"><polygon points="${GEOM.botPoly}"/></clipPath>
        <clipPath id="azoSvcCP"><polygon points="${GEOM.pillarPoly}"/></clipPath>
        <clipPath id="azoSvcCA"><polygon points="${GEOM.armPoly}"/></clipPath>
        <clipPath id="azoSvcCR"><polygon points="${GEOM.rightOfDiagClip}"/></clipPath>
      </defs>
      ${uDiag > 0 ? `<g clip-path="url(#azoSvcCZ)"><polygon points="${GEOM.diagPoly}" transform="translate(${dTx},${dTy})"/></g>` : ''}
      ${uTop > 0 ? `<g clip-path="url(#azoSvcCT)"><polygon points="${GEOM.topPoly}" transform="translate(${topTx},0)"/></g>` : ''}
      ${uBot > 0 ? `<g clip-path="url(#azoSvcCB)"><polygon points="${GEOM.botPoly}" transform="translate(${botTx},0)"/></g>` : ''}
      ${uPillar > 0 ? `<g clip-path="url(#azoSvcCP)"><polygon points="${GEOM.pillarPoly}" transform="translate(0,${pilTy})"/></g>` : ''}
      ${uArm > 0 ? `<g clip-path="url(#azoSvcCA)"><polygon points="${GEOM.armPoly}" transform="translate(${armTx},${armTy})"/></g>` : ''}
      ${uArc > 0 ? `<g clip-path="url(#azoSvcCR)"><path d="${GEOM.arcPath}" transform="rotate(${arcRot} ${GEOM.cx} ${GEOM.cy})"/></g>` : ''}
    `;
  }

  let raf = null;
  let startTs = null;

  function tick(now) {
    if (startTs === null) startTs = now;
    const t = (now - startTs) / 1000;
    const p = t < 0.18 ? 0 : (t < 1.78 ? (t - 0.18) / 1.60 : 1);
    svgEl.innerHTML = buildEncaixe(p);
    if (t < 1.85) {
      raf = requestAnimationFrame(tick);
    } else {
      raf = null;
    }
  }

  function playOnce() {
    if (reduceMotion || inVisualEditor) {
      svgEl.innerHTML = buildEncaixe(1);
      return;
    }
    if (raf) cancelAnimationFrame(raf);
    startTs = null;
    raf = requestAnimationFrame(tick);
  }

  // Aguarda a abertura da página liberar antes de animar o logo para que o visitante veja a montagem.
  function startWhenVisible() {
    if (reduceMotion || inVisualEditor) {
      svgEl.innerHTML = buildEncaixe(1);
      return;
    }
    const root = document.documentElement;
    if (!root.classList.contains('vendo-abertura')) {
      playOnce();
      return;
    }
    svgEl.innerHTML = '';
    const obs = new MutationObserver(() => {
      if (!root.classList.contains('vendo-abertura')) {
        obs.disconnect();
        playOnce();
      }
    });
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    setTimeout(() => {
      obs.disconnect();
      if (!svgEl.innerHTML) playOnce();
    }, 6500);
  }

  startWhenVisible();
  svgEl.closest('.inner-hero__media')?.addEventListener('click', playOnce);
})();
