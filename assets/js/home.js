import {galleryState} from './home-gallery.mjs';
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const slides = $('[data-home-gallery]');
  const originals = new Map($$('.tour-frame').map(frame=>[frame.querySelector('img').dataset.cmsSource,frame]));
  let frames = [...originals.values()];
  const editing = document.documentElement.dataset.azoPreviewPage === 'index';
  const hero = $('.hero');
  const toggle = $('.tour-toggle');
  const label = $('.tour-label');
  const progress = $('.tour-track i');
  const duration = 7600;
  const number = i => String(i + 1).padStart(2, '0');
  let active = 0;
  let target = 0;
  let paused = reduce.matches;
  let visible = true;
  let animation, clock, wipe;
  const indexOf = i => (i + frames.length) % frames.length;

  // Aproximação, saída e direção de cada tomada, respeitando os pontos de fuga.
  const views = [
    [1.012,1.076, 0,-.72], [1.085,1.025, -1,.55], [1.036,1.07, -1.4,1.7],
    [1.075,1.017, 1.1,-.2], [1.035,1.08, .9,-1.5], [1.08,1.02, -1.7,.3],
    [1.04,1.085, 1,-1.7], [1.01,1.083, 0,-.6], [1.06,1.024, -1.5,.55],
    [1.03,1.085, -.8,1.75], [1.092,1.012, 0,0]
  ];
  function load(i) {
    const img = frames[indexOf(i)].querySelector('img');
    if (!img.getAttribute('src')) img.src = window.AZO_CMS?.resolveAsset(img.dataset.src) || img.dataset.src;
    return img.decode();
  }
  function playback() {
    const running = visible && !document.hidden && !paused && !reduce.matches &&
      frames.length>1 && !slides.hasAttribute('data-position-group');
    [clock,animation].forEach(a => {
      if (!a || a.playState === 'finished') return;
      if (running) a.play();
      else a.pause();
    });
    toggle.classList.toggle('paused', paused);
    toggle.setAttribute('aria-label', paused ? 'Retomar apresentação' : 'Pausar apresentação');
    label.setAttribute('aria-live', paused ? 'polite' : 'off');
    if (running) load(active+1).catch(()=>{});
  }
  function begin() {
    clock?.cancel();
    animation?.cancel();
    const [from, to, start, end] = views[active % views.length];
    if (reduce.matches) {
      progress.style.transform = 'scaleX(' + (active+1)/frames.length + ')';
      return;
    }
    animation = frames[active].animate([
      { transform: 'translateX(' + start + '%) scale(' + from + ')' },
      { transform: 'translateX(' + end + '%) scale(' + to + ')' }
    ], {duration:duration+1450, easing:'linear', fill:'both'});
    clock = progress.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],
      {duration,fill:'both'});
    clock.onfinish = () => change(1);
    playback();
  }
  function clearOutgoing() {
    frames.forEach(frame => {
      frame.classList.remove('outgoing');
      frame.style.transform = '';
    });
    wipe?.cancel();
  }
  async function change(direction,manual=false,attempt=0) {
    if (frames.length<2 || slides.hasAttribute('data-position-group')) return;
    const next = target = indexOf(target+direction);
    if (next === active) return;
    try { await load(next); } catch {
      if (target !== next) return;
      if (attempt < frames.length-2) return change(direction,manual,attempt+1);
      target = active;
      begin();
      return;
    }
    if (target !== next) return;
    clearOutgoing();
    const old = frames[active];
    old.style.transform = getComputedStyle(old).transform;
    old.classList.remove('current');
    old.classList.add('outgoing');
    active = next;
    const fresh = frames[active];
    fresh.classList.add('current');
    $('.tour-number').textContent = number(active);
    label.textContent = number(active) + ' / ' + frames.length + ' · ' + fresh.querySelector('img').alt;
    begin();
    if (reduce.matches) { clearOutgoing(); return; }
    // Máscara de borda suave atravessa a imagem sem escurecer a fachada entre os quadros.
    const right = direction > 0;
    const mask = 'linear-gradient(to ' + (right ? 'right' : 'left') + ',black 34%,transparent 66%)';
    const stops = right ? ['100% 0','0% 0'] : ['0% 0','100% 0'];
    wipe = fresh.animate(stops.map(maskPosition => ({maskImage:mask,maskSize:'306% 100%',maskPosition})),
      {duration:manual ? 730 : 1450, easing:'cubic-bezier(.38,0,.22,1)'});
    wipe.onfinish = () => { old.classList.remove('outgoing'); old.style.transform=''; };
  }
  $('.tour-prev').addEventListener('click',()=>change(-1,true));
  $('.tour-next').addEventListener('click',()=>change(1,true));
  toggle.addEventListener('click',()=>{ paused=!paused; playback(); });
  let touch;
  hero.addEventListener('touchstart',e=>{ touch=e.touches.length===1 ? e.touches[0] : null; },{passive:true});
  hero.addEventListener('touchend',e=>{
    if (!touch) return;
    const dx=e.changedTouches[0].clientX-touch.clientX;
    const dy=e.changedTouches[0].clientY-touch.clientY;
    if(Math.abs(dx)>46 && Math.abs(dx)>Math.abs(dy)*1.7) change(dx<0?1:-1,true);
    touch=null;
  },{passive:true});
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting; playback()}).observe(hero);
  document.addEventListener('visibilitychange',playback);
  function syncGallery() {
    const {assetMap, galleryItems} = window.AZO_CMS;
    const {visible:paths} = galleryState([...originals.keys()], assetMap, galleryItems);
    clearOutgoing();
    frames = paths.map((path,i)=>{
      let frame = originals.get(path);
      if (!frame) {
        frame = document.createElement('figure');
        frame.className = 'tour-frame';
        frame.style.setProperty('--focus','50% 50%');
        const img = new Image();
        img.dataset.cmsSource = img.dataset.src = path;
        img.dataset.azoPositionKey = 'home:'+path;
        img.alt = 'Foto da abertura '+number(i);
        img.decoding = 'async';
        frame.append(img);
      }
      frame.classList.toggle('current',i===0);
      return frame;
    });
    slides.replaceChildren(...frames);
    active = target = 0;
    $('.tour-number').textContent = '01';
    $('.tour-total').textContent = String(frames.length).padStart(2,'0');
    $('.tour-nav').hidden = frames.length === 1;
    label.textContent = frames[0].querySelector('img').alt;
    load(0).catch(()=>change(1));
    // O seletor visual precisa da miniatura de cada foto, inclusive as sobrepostas.
    if (editing) frames.forEach((_,i)=>load(i).catch(()=>{}));
    begin();
  }
  if (editing) new MutationObserver(playback).observe(slides,{attributes:true,attributeFilter:['data-position-group']});
  if (window.AZO_CMS?.galleryItems) syncGallery();
  else {
    window.addEventListener('azo:gallery-ready',syncGallery,{once:true});
    begin();
  }

  const strip = $('.ticker-track');
  const [first,...copies] = $$('.ticker-loop');
  const syncWords = () => copies.forEach(copy=>{
    [...copy.children].forEach((word,i)=>{word.textContent=first.children[i].textContent});
  });
  syncWords();
  new MutationObserver(syncWords).observe(first,{characterData:true,childList:true,subtree:true});
  function syncStrip() {
    const stationary = reduce.matches;
    const stopped = strip.classList.contains('paused');
    strip.setAttribute('aria-label',stationary ? 'Áreas de atuação da AZO' :
      (stopped ? 'Retomar' : 'Pausar') + ' faixa de arquitetura e serviços');
    strip.setAttribute('aria-disabled',String(stationary));
  }
  strip.addEventListener('click',()=>{
    if (reduce.matches) return;
    strip.classList.toggle('paused');
    syncStrip();
  });
  reduce.addEventListener('change',syncStrip);
  syncStrip();

  // Só a entrada e a saída escolhem o sentido. O relógio do próprio vídeo controla o traço.
  const drawing = $('.drawing');
  const sketch = $('video',drawing);
  const build = {start:.30, end:5.60, rate:1.215, ease:.28};
  const erase = {start:7.60, end:11.20, rate:.891, ease:.45};
  let present = false, lastVisibility = 0, ready = false;

  // Curvas do loop HQ. Se a pessoa voltar no meio de um traço, trocar de trecho
  // no quadro equivalente, sem pular para o papel vazio ou para a casa pronta.
  function progressAt(t, ease) {
    return t + ease*t*(1-t)*(2*t-1);
  }
  function reverseAt(time, from, to) {
    const t = Math.max(0,Math.min(1,(time-from.start)/(from.end-from.start)));
    const progress = 1-progressAt(t,from.ease);
    let low = 0, high = 1;
    for (let i=0; i<12; i++) {
      const mid = (low+high)/2;
      if (progressAt(mid,to.ease)<progress) low=mid;
      else high=mid;
    }
    return to.start + (to.end-to.start)*(low+high)/2;
  }
  function showDrawing() {
    if (reduce.matches || document.hidden || sketch.error) {
      sketch.pause();
      return;
    }
    if (!ready) {
      if (present && sketch.preload==='none') {
        drawing.classList.add('waiting');
        sketch.preload='auto';
        sketch.load();
      }
      return;
    }
    const time=sketch.currentTime;
    const complete=time>=build.end && time<=erase.start;
    const blank=time<=build.start || time>=erase.end;
    if (present ? complete : blank) {
      sketch.pause();
      return;
    }
    if (present && time>erase.start) sketch.currentTime=reverseAt(time,erase,build);
    if (!present && time<erase.start) sketch.currentTime=reverseAt(time,build,erase);
    sketch.playbackRate=present ? build.rate : erase.rate;
    sketch.muted=true;
    sketch.play().catch(error=>{
      if (error.name!=='AbortError') drawing.classList.add('still');
    });
  }
  sketch.addEventListener('timeupdate',()=>{
    if (sketch.paused || sketch.seeking) return;
    if (sketch.currentTime >= (present ? build.end : erase.end)) sketch.pause();
  });
  sketch.addEventListener('playing',()=>drawing.classList.remove('waiting'));
  sketch.addEventListener('error',()=>drawing.classList.add('still'));
  sketch.addEventListener('loadedmetadata',async ()=>{
    // Permitir a troca de trecho também em servidores locais sem HTTP Range.
    if ((!sketch.seekable.length || !sketch.seekable.end(0)) && /^https?:/.test(sketch.currentSrc)) {
      try {
        const response=await fetch(sketch.currentSrc);
        if (!response.ok) throw Error();
        sketch.src=URL.createObjectURL(await response.blob());
      } catch { drawing.classList.add('still'); }
      return;
    }
    ready=true;
    showDrawing();
  });
  new IntersectionObserver(([entry])=>{
    const visible=entry.intersectionRatio;
    // Começar assim que aparece e desfazer enquanto a maior parte ainda está visível.
    const entering=visible>lastVisibility && visible>=.16;
    const leaving=visible<lastVisibility && visible<.8;
    lastVisibility=visible;
    if ((entering && !present) || (leaving && present)) {
      present=entering;
      showDrawing();
    }
  },{rootMargin:'-80px 0px 0px',threshold:[0,.16,.3,.5,.65,.8,.9,1]}).observe(drawing);

  // Acompanha cada ícone separadamente, inclusive quando ficam empilhados no celular.
  const drawings = new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (!entry.isIntersecting) entry.target.classList.remove('in-view');
      else if (entry.intersectionRatio >= .65) entry.target.classList.add('in-view');
    }
  },{threshold:[0,.65]});
  $('.method-grid').classList.add('animated');
  $$('.method-card__glyph').forEach(icon=>drawings.observe(icon));
  drawings.observe($('.integration-visual'));
  document.addEventListener('visibilitychange',showDrawing);
  reduce.addEventListener('change',()=>{
    paused=reduce.matches;
    clearOutgoing(); begin(); playback(); showDrawing();
  });

  const menu=$('.menu-toggle'), mobile=$('.mobile-nav');
  function menuStatus(){
    const open=mobile.classList.contains('open');
    menu.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');
    menu.setAttribute('aria-expanded',String(open));
    menu.classList.toggle('open',open);
    mobile.inert=!open;
  }
  new MutationObserver(menuStatus).observe(mobile,{attributes:true,attributeFilter:['class']});
  menuStatus();
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && mobile.classList.contains('open')) { menu.click(); menu.focus(); }
  });
  $('.brand').addEventListener('click',()=>{ if(mobile.classList.contains('open')) menu.click() });
  matchMedia('(max-width:1050px)').addEventListener('change',e=>{
    if(!e.matches && mobile.classList.contains('open')) menu.click();
  });
  for (const tab of $$('.service-tab')) {
    const update = () => tab.setAttribute('aria-pressed',String(tab.classList.contains('active')));
    new MutationObserver(update).observe(tab,{attributes:true,attributeFilter:['class']});
    update();
  }
})();
