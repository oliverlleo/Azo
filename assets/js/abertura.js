// Abertura comum às páginas públicas. Executar junto ao marcador, antes do conteúdo.
(() => {
  const script = document.currentScript;
  const sheet = script.previousElementSibling;
  if (sheet?.id !== 'abertura-azo' || location.hash || document.documentElement.dataset.azoPreviewPage ||
      location.href==='about:srcdoc' || new URLSearchParams(location.search).has('ve3')) return;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const logo = new URL('../images/logo-azo.png', script.src).href;
  sheet.innerHTML = `<div class="ab-folha" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div class="ab-centro">
    <svg class="ab-desenho" viewBox="76 -24 560 202" fill="none" aria-hidden="true">
      <defs>
        <clipPath id="ab-marca"><rect x="155" y="17" width="404" height="120"/></clipPath>
        <mask id="ab-tracado" x="155" y="17" width="404" height="120" maskUnits="userSpaceOnUse">
          <g fill="none" stroke="white" stroke-width="16" stroke-linejoin="miter" stroke-linecap="round">
            <path pathLength="1" d="M166.5 131L225.3 27L284 131"/>
            <path pathLength="1" d="M312 27.5H407L318.6 127.5H415"/>
            <path pathLength="1" d="M493.5 28A50.1 50.1 0 1 1 493.49 28Z"/>
          </g>
        </mask>
      </defs>
      <g class="ab-guias">
        <path d="M110 27.5H597M110 128H597"/>
        <path d="M102 27.5V128m-3.6-97 7.2-7.2m-7.2 108.3 7.2-7.2"/>
        <path class="ab-secundarias" d="M145 77.8H586M225 -4V148M364 -2V146M493.5 -3V149"/>
        <path d="M154 148L243 -8M211 2L293 145M303 144L428 3" opacity=".65"/>
        <circle cx="493.5" cy="78" r="61" stroke-dasharray="62 222 61 38" opacity=".6"/>
        <path d="M157 153H551M167 149V157M284 149V157M316 149V157M412 149V157M443 149V157M544 149V157" opacity=".65"/>
      </g>
      <g class="ab-marcas"><path d="M220 27.5H230M225 22.5V32.5M488.5 78H498.5M493.5 73V83M539 128H549M544 123V133"/></g>
      <g clip-path="url(#ab-marca)">
        <image class="ab-fantasma" href="${logo}" width="711" height="232"/>
        <image href="${logo}" width="711" height="232" mask="url(#ab-tracado)"/>
      </g>
      <circle class="ab-ponta" r="2.5" fill="#9b5029"/>
    </svg>
    <p class="ab-assinatura">Criação &amp; Construção</p>
  </div>
  <div class="ab-andamento" aria-hidden="true">
    <div class="ab-legenda"><span>Carregando</span><span class="ab-conta">000%</span></div>
    <div class="ab-regua"><i></i></div>
  </div>`;
  sheet.hidden = false;
  document.documentElement.classList.add('vendo-abertura');
  const paths = [...sheet.querySelectorAll('#ab-tracado path')];
  const lengths=paths.map(path=>path.getTotalLength());
  const epochs=[[.07,.38],[.26,.60],[.47,.82]];
  const tip=sheet.querySelector('.ab-ponta');
  const paper=sheet.querySelector('.ab-guias');
  const marks=sheet.querySelector('.ab-marcas');
  const line=sheet.querySelector('.ab-regua i');
  const counter=sheet.querySelector('.ab-conta');
  const signature=sheet.querySelector('.ab-assinatura');
  let frame=0;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>x*x*(3-2*x);
  for(const path of paths)path.style.strokeDasharray='1 1';
  function paint(p){
    let point=null;
    paths.forEach((path,i)=>{
      const u=clamp((p-epochs[i][0])/(epochs[i][1]-epochs[i][0]));
      const done=smooth(u);
      path.style.opacity=done===0?'0':'1';
      path.style.strokeDashoffset=String(1-done);
      if(u>0&&u<1)point=path.getPointAtLength(done*lengths[i]);
    });
    tip.style.opacity=point?'1':'0';
    if(point){tip.setAttribute('cx',point.x);tip.setAttribute('cy',point.y)}
    const guides=clamp(p/.16);
    paper.style.opacity=String(guides*(.53-.31*clamp((p-.78)/.17)));
    marks.style.opacity=String(guides*.52);
    const reveal=smooth(clamp((p-.52)/.24));
    signature.style.opacity=String(reveal);
    signature.style.transform='translateY('+((1-reveal)*4)+'px)';
    line.style.transform='scaleX('+p+')';
    counter.textContent=String(Math.round(100*p)).padStart(3,'0')+'%';
  }
  const held = new Set();
  const controller = new AbortController();
  const {signal} = controller;
  let released = false;

  function holdContent() {
    for (const element of document.querySelectorAll('body > header,body > nav,body > main,body > footer')) {
      if (!element.inert) {
        held.add(element);
        element.inert = true;
      }
    }
  }
  function release(instant = false) {
    if (released) return;
    released = true;
    clearTimeout(deadline);
    controller.abort();
    cancelAnimationFrame(frame);
    paint(1);
    sheet.classList.add('saindo');
    const reveal = () => {
      sheet.hidden = true;
      document.documentElement.classList.remove('vendo-abertura');
      held.forEach(element => {element.inert = false});
      held.clear();
    };
    if (instant || media.matches) reveal();
    else setTimeout(reveal, 205);
  }

  function untilEvent(target, name) {
    return new Promise(resolve => {
      target.addEventListener(name, resolve, {once:true,signal});
      signal.addEventListener('abort', resolve, {once:true});
    });
  }
  async function dataReady() {
    const state = document.documentElement.dataset;
    if (sheet.dataset.await === 'obra' && !state.obraReady) await untilEvent(window, 'azo:obra-ready');
    if (sheet.dataset.await === 'cms' && !state.cmsReady) await untilEvent(window, 'azo:cms-ready');
  }
  function initialMedia() {
    const hero = document.querySelector('main .tour-frame.current, main .inner-hero__media, main .obra-hero__media, main .page-hero');
    const img = hero?.querySelector('img');
    if (img) return img.decode();
    const video = hero?.querySelector('video');
    if (video?.poster) {
      const poster = new Image();
      poster.src = video.poster;
      return poster.decode();
    }
    if (video && video.readyState < 2 && !video.error) {
      return Promise.race([untilEvent(video, 'loadeddata'), untilEvent(video, 'error')]);
    }
  }
  async function ready() {
    if (document.readyState === 'loading') await untilEvent(document, 'DOMContentLoaded');
    if (released) return;
    holdContent();
    await dataReady();
    if (released) return;
    await new Promise(requestAnimationFrame);
    if (released) return;
    holdContent();
    await Promise.allSettled([initialMedia(), document.querySelector('.brand img')?.decode(), document.fonts.ready]);
    release();
  }

  // O site estático também precisa abrir quando um serviço de dados ou mídia falha.
  const deadline = setTimeout(release, sheet.dataset.await === 'obra' ? 10000 : 6000);
  const since = performance.now();
  function draw(now) {
    const fraction = .94 * (1 - Math.exp(-Math.max(0, now - since)/330));
    paint(media.matches ? .94 : fraction);
    if (!media.matches) frame = requestAnimationFrame(draw);
  }
  draw(since);
  window.addEventListener('pagehide', () => release(true), {once:true,signal});
  ready().catch(() => release());
})();
