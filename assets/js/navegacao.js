// A mesma navegação atende as páginas estáticas e as obras montadas após a consulta.
(() => {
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
    const sx = t => ((ax * t + bx) * t + cx) * t;
    const sy = t => ((ay * t + by) * t + cy) * t;
    const dx = t => (3 * ax * t + 2 * bx) * t + cx;
    return x => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const err = sx(t) - x;
        if (Math.abs(err) < 1e-6) break;
        const d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= err / d;
      }
      return sy(Math.max(0, Math.min(1, t)));
    };
  }

  const easeArch = cubicBezier(0.22, 1, 0.36, 1);
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const sub = (p, a, b) => clamp((p - a) / (b - a));

  function logoEncaixeMarkup(p) {
    if (p <= 0.0001) return '';
    const uD = easeArch(sub(p, 0.00, 0.44));
    const uT = easeArch(sub(p, 0.14, 0.58));
    const uB = easeArch(sub(p, 0.21, 0.65));
    const uP = easeArch(sub(p, 0.34, 0.75));
    const uA = easeArch(sub(p, 0.54, 0.89));
    const uO = easeArch(sub(p, 0.48, 1.00));
    return `<defs>
      <clipPath id="mn_cZ"><polygon points="${GEOM.outerZBoxClip}"/></clipPath>
      <clipPath id="mn_cT"><polygon points="${GEOM.topPoly}"/></clipPath>
      <clipPath id="mn_cB"><polygon points="${GEOM.botPoly}"/></clipPath>
      <clipPath id="mn_cP"><polygon points="${GEOM.pillarPoly}"/></clipPath>
      <clipPath id="mn_cA"><polygon points="${GEOM.armPoly}"/></clipPath>
      <clipPath id="mn_cR"><polygon points="${GEOM.rightOfDiagClip}"/></clipPath>
    </defs>
    ${uD > 0 ? `<g clip-path="url(#mn_cZ)"><polygon points="${GEOM.diagPoly}" transform="translate(${((1 - uD) * 176.5).toFixed(2)},${(-(1 - uD) * 190.9).toFixed(2)})"/></g>` : ''}
    ${uT > 0 ? `<g clip-path="url(#mn_cT)"><polygon points="${GEOM.topPoly}" transform="translate(${((1 - uT) * 178).toFixed(2)},0)"/></g>` : ''}
    ${uB > 0 ? `<g clip-path="url(#mn_cB)"><polygon points="${GEOM.botPoly}" transform="translate(${(-(1 - uB) * 178).toFixed(2)},0)"/></g>` : ''}
    ${uP > 0 ? `<g clip-path="url(#mn_cP)"><polygon points="${GEOM.pillarPoly}" transform="translate(0,${((1 - uP) * 145).toFixed(2)})"/></g>` : ''}
    ${uA > 0 ? `<g clip-path="url(#mn_cA)"><polygon points="${GEOM.armPoly}" transform="translate(${(-(1 - uA) * 74).toFixed(2)},${(-(1 - uA) * 63).toFixed(2)})"/></g>` : ''}
    ${uO > 0 ? `<g clip-path="url(#mn_cR)"><path d="${GEOM.arcPath}" transform="rotate(${(-(1 - uO) * 204).toFixed(2)} ${GEOM.cx} ${GEOM.cy})"/></g>` : ''}`;
  }

  function normalizePath(pathname) {
    return pathname
      .replace(/\/index\.html?$/i, '/')
      .replace(/\.html?$/i, '')
      .replace(/\/+$/, '') || '/';
  }

  function syncMobileLinks(mobile) {
    const links = [...mobile.children].filter(el => el.tagName === 'A');
    const currentPath = normalizePath(location.pathname);

    let ctaLink = links.find(el => el.dataset.azoMobileCta === '1')
      || links.find(el => !el.dataset.obraMenu && /(?:^|\/)contato(?:\.html|\/)?(?:[?#]|$)/i.test((el.getAttribute('href') || '').trim()));
    if (!ctaLink) {
      const staticLinks = links.filter(el => !el.dataset.obraMenu);
      if (staticLinks.length >= 6) ctaLink = staticLinks[5];
    }
    if (ctaLink) ctaLink.dataset.azoMobileCta = '1';

    let regularIdx = 0;
    for (const link of links) {
      const rawHref = (link.getAttribute('href') || '').trim();
      const isCta = link === ctaLink;
      link.classList.toggle('mobile-nav__cta', isCta);

      if (isCta) {
        link.style.setProperty('--mnav-delay', '285ms');
        link.classList.remove('active');
        continue;
      }

      link.style.setProperty('--mnav-delay', `${85 + regularIdx * 45}ms`);
      regularIdx++;

      let isActive = false;
      try {
        const target = new URL(rawHref, location.href);
        if (target.origin === location.origin && !target.hash) {
          isActive = normalizePath(target.pathname) === currentPath;
        }
      } catch {}
      link.classList.toggle('active', isActive);
    }
  }

  function iniciar() {
    const header = document.querySelector('.site-header');
    const toggle = header?.querySelector('.menu-toggle');
    const mobile = document.querySelector('.mobile-nav');
    if (!toggle || !mobile) return;

    mobile.id ||= 'mobile-navigation';
    toggle.setAttribute('aria-controls', mobile.id);

    const isVisualEditor = new URLSearchParams(location.search).has('ve3');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

    // Scrim fora do <nav>, sem afetar seletores nth-of-type do CMS.
    let scrim = document.querySelector('.mobile-nav-scrim');
    if (!scrim) {
      scrim = document.createElement('div');
      scrim.className = 'mobile-nav-scrim';
      scrim.setAttribute('data-cms-ignore', '');
      scrim.setAttribute('aria-hidden', 'true');
      mobile.parentNode?.insertBefore(scrim, mobile);
    }

    let logoSvg = mobile.querySelector('.mobile-nav__logo');
    let closeBtn = mobile.querySelector('.mobile-nav__close');
    let logoRaf = 0;

    function playLogo(delayMs = 95) {
      if (!logoSvg) return;
      cancelAnimationFrame(logoRaf);
      if (reducedMotion.matches) {
        logoSvg.innerHTML = logoEncaixeMarkup(1);
        return;
      }
      const start = performance.now() + delayMs;
      const tick = now => {
        const t = (now - start) / 1000;
        const p = t <= 0 ? 0 : clamp(t / 1.28);
        logoSvg.innerHTML = logoEncaixeMarkup(p);
        if (p < 1) logoRaf = requestAnimationFrame(tick);
      };
      logoRaf = requestAnimationFrame(tick);
    }

    // Elementos decorativos (cabeçalho com logo animado + rodapé de contato) são
    // marcados com data-cms-ignore e omitidos no editor visual (?ve3=1).
    if (!isVisualEditor) {
      if (!mobile.querySelector('.mobile-nav__head')) {
        const head = document.createElement('header');
        head.className = 'mobile-nav__head';
        head.setAttribute('data-cms-ignore', '');
        head.innerHTML = `<button type="button" class="mobile-nav__brand" aria-label="Rever animação da marca AZO">
            <svg class="mobile-nav__logo" viewBox="0 0 224 232" aria-hidden="true"></svg>
            <span class="mobile-nav__brand-text"><strong>AZO</strong><span>Criação &amp; Construção</span></span>
          </button>
          <button type="button" class="mobile-nav__close" aria-label="Fechar menu">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"/></svg>
          </button>`;
        mobile.prepend(head);
        logoSvg = head.querySelector('.mobile-nav__logo');
        closeBtn = head.querySelector('.mobile-nav__close');
        head.querySelector('.mobile-nav__brand')?.addEventListener('click', () => playLogo(0));
      }

      if (!mobile.querySelector('.mobile-nav__foot')) {
        const foot = document.createElement('footer');
        foot.className = 'mobile-nav__foot';
        foot.setAttribute('data-cms-ignore', '');
        foot.innerHTML = `<div><a href="tel:+5515997180355">(15) 99718-0355</a><a class="mobile-nav__foot-email" href="mailto:contato@azocc.com.br">contato@azocc.com.br</a></div><div class="mobile-nav__foot-city">Sorocaba · SP</div>`;
        mobile.append(foot);
      }

      if (logoSvg) logoSvg.innerHTML = logoEncaixeMarkup(1);
    }

    syncMobileLinks(mobile);
    new MutationObserver(() => syncMobileLinks(mobile)).observe(mobile, { childList: true });

    function setOpen(open) {
      mobile.classList.toggle('open', open);
      scrim.classList.toggle('open', open);
      mobile.inert = !open;
      toggle.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
      document.body.classList.toggle('no-scroll', open);
      if (open) {
        playLogo(95);
        closeBtn?.focus({ preventScroll: true });
      }
    }

    function close(restoreFocus = false) {
      if (mobile.classList.contains('open')) {
        setOpen(false);
        if (restoreFocus) toggle.focus();
      }
    }

    toggle.addEventListener('click', () => setOpen(!mobile.classList.contains('open')));
    closeBtn?.addEventListener('click', () => close(true));
    scrim.addEventListener('click', () => close(true));
    header.querySelector('.brand')?.addEventListener('click', () => close(false));
    mobile.addEventListener('click', event => {
      if (event.target.closest('a')) close(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && mobile.classList.contains('open')) close(true);
    });
    matchMedia('(max-width:1050px)').addEventListener('change', event => {
      if (!event.matches) close(false);
    });
    const syncHeader = () => header.classList.toggle('scrolled', scrollY > 24);
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
    window.addEventListener('pagehide', () => close(false));
  }

  if (document.getElementById('obra-public-root')) {
    window.addEventListener('azo:obra-ready', iniciar, { once: true });
  } else {
    iniciar();
  }
})();
