import { catalog } from './portfolio-catalog.js';
import { applyPageOverrides } from './cms-core.js';
import { applyImagePositionItems, imagePositionKey } from './image-position.mjs';
import { BACKGROUND, slidesFor, videoId } from './portfolio-media.mjs';
import { publicUrl, loadMedia } from './portfolio-media-store.js';

const editor = document.documentElement.dataset.azoPreviewPage === 'projetos';

const $ = (s,root=document)=>root.querySelector(s);
const all = (s,root=document)=>[...root.querySelectorAll(s)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const pad = n=>String(n).padStart(2,'0');
const path = p=>'projeto.html?projeto='+encodeURIComponent(p.key);
const displayTitle = p=>p.title.replace(/^CASA\b/i,'Casa').replace(/^APTO\b/i,'Apto');
const icons = {
  arrow:'M3 12h18m-7-7 7 7-7 7',
  up:'M5 19 19 5M6 5h13v13',
  down:'M12 2v20m-7-7 7 7 7-7',
  prev:'M21 12H3m7-7-7 7 7 7',
  pause:'M9 5v14M15 5v14',
  play:'M7 4 20 12 7 20Z',
  grade:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  lista:'M2 5h20M2 12h20M2 19h20',
  close:'M5 5l14 14M5 19 19 5',
  zoom:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'
};
function node(tag, cls='', text='') {
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  return el;
}
function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('i','i-'+name);
  const line=document.createElementNS(svg.namespaceURI,'path');
  line.setAttribute('d',icons[name]);
  svg.append(line);
  return svg;
}
function button(label,shape,cls='round-icon') {
  const b=node('button',cls);
  b.setAttribute('aria-label',label);
  b.append(icon(shape));
  return b;
}
function image(src,alt='',lazy=false) {
  const img=new Image();
  img.alt=alt;
  if(lazy) img.loading='lazy';
  img.decoding='async';
  img.src=src;
  return img;
}
function fallback(img, list) {
  let i=0;
  img.onerror=()=>{
    if (i<list.length) img.src=list[i++];
    else img.onerror=null;
  };
}
function title(el,p) {
  const name=displayTitle(p);
  const last=name.lastIndexOf(' ');
  el.replaceChildren(name.substring(0,last+1),node('em','',name.slice(last+1)));
}
function surface(el,p) {
  const img=image(p.cover,'',true);
  fallback(img,p.photos.filter(i=>i.url!==p.cover).map(i=>i.url));
  if(p.position) img.style.objectPosition=p.position.map(v=>v+'%').join(' ');
  el.prepend(img);
}
function showMessage(message,label,href) {
  const el=$('#status'), a=node('a','',label);
  a.href=href;
  el.replaceChildren(node('p','',message),a);
  el.hidden=false;
}

const observer=new IntersectionObserver(entries=>{
  for(const e of entries) if(e.isIntersecting) {
    e.target.classList.add('arrived');
    observer.unobserve(e.target);
  }
},{rootMargin:'0px 0px 35px'});
function reveal(el) {
  el.dataset.rise='';
  observer.observe(el);
  return el;
}

// A apresentação usa só fotos desta galeria. Uma nova foto entra após a decodificação.
function sequence(scene, controls, urls, vertical=false, position=null, onSlide=null) {
  const slides=vertical ? [...new Set(urls)].slice(0,6) : urls;
  const first=$('img',scene) || image(slides[0]);
  if(first.src!==slides[0])first.src=slides[0];
  fallback(first,slides.slice(1));
  first.classList.add('current');
  if(position) first.style.objectPosition=position.map(n=>n+'%').join(' ');
  scene.append(first);
  onSlide?.(first);
  const time=vertical?4800:6800;
  let i=0,visible=false,paused=motion.matches,busy=false;
  const toggle=button('Pausar apresentação','pause','play-state');
  const current=node('span','slide-number','01');
  const meter=node('span','meter');
  const line=node('i');
  meter.append(line);
  const prev=button('Foto anterior','prev');
  const next=button('Próxima foto','arrow');
  controls.append(toggle,current,meter,node('span','slide-number',pad(slides.length)),prev,next);
  if(slides.length<2) controls.hidden=true;
  const progress=line.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:time,fill:'forwards'});
  function sync() {
    const run=slides.length>1 && visible && !paused && !document.hidden && !busy;
    scene.classList.toggle('still',!run);
    if(run)progress.play();else progress.pause();
    toggle.setAttribute('aria-label',paused?'Reproduzir apresentação':'Pausar apresentação');
    toggle.replaceChildren(icon(paused?'play':'pause'));
  }
  async function step(offset) {
    if(busy || slides.length<2)return;
    busy=true;
    progress.pause();
    const target=(i+offset+slides.length)%slides.length;
    const img=image(slides[target]);
    try {
      await img.decode();
      const old=$('img.current',scene);
      if(old) {
        old.classList.remove('current');
        setTimeout(()=>old.remove(),motion.matches?0:1100);
      }
      img.classList.add('current','incoming');
      scene.append(img);
      onSlide?.(img);
      i=target;
      current.textContent=pad(i+1);
    } catch {
      slides.splice(target,1);
      if (target<i)i--;
      if(slides.length<2)controls.hidden=true;
      current.textContent=pad(i+1);
      meter.nextElementSibling.textContent=pad(slides.length);
    } finally {
      busy=false;
      progress.currentTime=0;
      sync();
    }
  }
  progress.onfinish=()=>step(1);
  prev.onclick=()=>step(-1);
  next.onclick=()=>step(1);
  toggle.onclick=()=>{paused=!paused;sync()};
  motion.addEventListener('change',()=>{paused=motion.matches;sync()});
  document.addEventListener('visibilitychange',sync);
  new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    sync();
  }).observe(scene);
  sync();
}

function projectCard(p) {
  const a=node('a','project-link');
  a.href=path(p);
  a.dataset.portfolioKey=p.key;
  const picture=node('div','cover');
  surface(picture,p);
  const action=node('span','cover-open','Ver projeto');
  action.append(icon('up'));
  picture.append(action);
  const label=node('div','caption');
  const heading=node('h2');
  title(heading,p);
  const arrow=node('span','corner');
  arrow.append(icon('up'));
  label.append(heading,arrow);
  a.append(picture,label);
  return a;
}

function overview(groups,slides,onSlide) {
  const h1=$('.atlas-copy h1');
  const second=h1.lastChild;
  if(!editor && second?.nodeType===Node.TEXT_NODE)second.replaceWith(node('em','',second.textContent));
  const scene=$('.atlas-scene');
  sequence(scene,$('.hero-tools'),slides,false,null,onSlide);
  let kind=params.get('categoria')==='interiores'?'interiores':'exteriores';
  let view=params.get('vista')==='lista'?'lista':'grade';
  const works=$('#works');
  const url=()=>{
    if(editor)return;
    const u=new URL(location.href);
    for(const [k,v,test] of [['categoria',kind,'exteriores'],['vista',view,'grade']]){
      if(v===test)u.searchParams.delete(k); else u.searchParams.set(k,v);
    }
    history.replaceState(history.state,'',u);
  };
  function layout(){
    works.dataset.view=view;
    for(const b of all('[data-layout]')) b.setAttribute('aria-pressed',String(b.dataset.layout===view));
  }
  function render() {
    for(const b of all('[data-kind]')) b.setAttribute('aria-pressed',String(b.dataset.kind===kind));
    const links=groups[kind].map(projectCard);
    if(!links.length) works.replaceChildren(node('p','','Nenhum projeto publicado nesta categoria.'));
    else works.replaceChildren(...links);
    links.forEach(reveal);
    layout();
  }
  for(const b of all('[data-kind]')){
    $('sup',b).textContent=pad(groups[b.dataset.kind].length);
    b.onclick=()=>{if(kind!==b.dataset.kind){kind=b.dataset.kind;url();render()}};
  }
  for(const b of all('[data-layout]')){
    b.append(icon(b.dataset.layout));
    b.onclick=()=>{
      if(view===b.dataset.layout)return;
      view=b.dataset.layout;url();layout();
      if(!motion.matches)works.animate([{opacity:0.55},{opacity:1}],{duration:240});
    };
  }
  works.addEventListener('click',e=>{
    if(editor || !e.target.closest('a'))return;
    history.replaceState({y:window.scrollY},'',location.href);
  });
  render();
  if(history.state?.y && performance.getEntriesByType('navigation')[0]?.type==='back_forward') {
    scrollTo({top:history.state.y,behavior:'instant'});
  }
}

async function optionalMedia(id) {
  try { return await loadMedia(id); }
  catch(error) {
    console.warn('[AZO] Usando apresentação padrão.',error);
    return [];
  }
}

function film(p,video) {
  const box=$('.film');
  const tools=$('.film-tools');
  const source=$('video',box);
  function photos() {
    source.hidden=true;
    tools.hidden=false;
    sequence($('.film-scene'),tools,[p.cover,...p.photos.map(i=>i.url)],true,p.position);
  }
  if(!video)return photos();
  tools.hidden=true;
  // Sem a capa horizontal como poster, a abertura aguarda o primeiro quadro do vídeo.
  source.preload='auto';
  source.hidden=false;
  source.muted=true;
  source.setAttribute('aria-label','Vídeo de '+displayTitle(p));
  let visible=false, paused=false;
  function sync() {
    if(!visible || document.hidden || motion.matches)source.pause();
    else if(!paused)source.play().catch(()=>{ /* Controles nativos disponíveis. */ });
  }
  source.onpause=()=>{if(visible && !document.hidden && !motion.matches)paused=true};
  source.onplay=()=>{paused=false};
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    sync();
  });
  source.onerror=()=>{
    observer.disconnect();
    document.removeEventListener('visibilitychange',sync);
    motion.removeEventListener('change',sync);
    source.onerror=null;
    photos();
  };
  source.src=publicUrl(video.path);
  observer.observe(box);
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',sync);
}

function gallery(p) {
  const photos=p.photos, dialog=$('#viewer');
  const total=photos.length,stage=$('.view-stage'), shot=$('img',stage);
  $('.view-head span').textContent=displayTitle(p);
  $('.section-line span').textContent=pad(total)+(total===1?' imagem':' imagens');
  const alt=(photo,i)=>photo.alt||displayTitle(p)+' · '+(i+1);
  let i=0;
  function show(idx) {
    i=(idx+total)%total;
    const photo=photos[i];
    shot.src=photo.url;
    shot.alt=alt(photo,i);
    $('.view-foot span').textContent=pad(i+1)+' / '+pad(total);
    if(!motion.matches)shot.animate([{opacity:.35},{opacity:1}],{duration:200});
  }
  function open(idx) {
    show(idx);
    document.documentElement.classList.add('viewing');
    dialog.showModal();
  }
  const prev=$('[data-prev]'),next=$('[data-next]'),close=$('[data-close]');
  close.append(icon('close'));prev.append(icon('prev'));next.append(icon('arrow'));
  if(total<2)prev.hidden=next.hidden=true;
  close.onclick=()=>dialog.close();
  prev.onclick=()=>show(i-1);
  next.onclick=()=>show(i+1);
  dialog.onkeydown=e=>{
    if(e.key==='ArrowRight')show(i+1);
    if(e.key==='ArrowLeft')show(i-1);
  };
  dialog.onclick=e=>{if(e.target===stage||e.target===dialog)dialog.close()};
  dialog.onclose=()=>document.documentElement.classList.remove('viewing');
  let start;
  stage.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
  stage.addEventListener('touchend',e=>{
    if(!start)return;
    const delta=e.changedTouches[0].clientX-start.clientX;
    if(Math.abs(delta)>48 && Math.abs(delta)>Math.abs(e.changedTouches[0].clientY-start.clientY))show(i+(delta<0?1:-1));
    start=null;
  });
  photos.forEach((photo,index)=>{
    const b=node('button','photo');
    b.setAttribute('aria-label','Ampliar imagem '+(index+1)+' de '+total);
    const img=image(photo.url,alt(photo,index),true);
    img.onload=()=>b.style.aspectRatio=img.naturalWidth+'/'+img.naturalHeight;
    const expand=node('span','expand');
    expand.append(icon('zoom'));
    b.append(img,expand);
    b.onclick=()=>open(index);
    $('.frames').append(reveal(b));
  });
  // Sem memorial publicado, a apresentação é feita pelos próprios ambientes.
  if(!p.description) {
    const samples=node('div','samples');
    const count=Math.min(total,4);
    for(let n=0;n<count;n++) {
      const idx=Math.floor(n*total/count);
      const pick=node('button','sample');
      pick.setAttribute('aria-label','Ampliar imagem '+(idx+1)+' de '+total);
      pick.append(image(photos[idx].url,alt(photos[idx],idx),true));
      pick.onclick=()=>open(idx);
      samples.append(pick);
    }
    $('.story').after(samples);
    $('.go-photos').textContent='Ver galeria ('+total+')';
  }
}

async function detail(groups) {
  const allProjects=[...groups.exteriores,...groups.interiores];
  const p=params.has('projeto')?allProjects.find(p=>p.key===params.get('projeto')):allProjects[0];
  if(!p) {
    showMessage('Este projeto não está disponível.','Voltar aos projetos','projetos.html');
    return;
  }
  const list=groups[p.section];
  const other=list.length>1?list[(list.indexOf(p)+1)%list.length]:allProjects.find(item=>item!==p);
  $('.project-intro').hidden=$('#galeria').hidden=false;
  document.title=displayTitle(p)+' · '+p.category+' | AZO';
  const back=$('.return');
  back.prepend(icon('prev'));
  if(p.section==='interiores')back.href+='?categoria=interiores';
  if(document.referrer && new URL(document.referrer).pathname.endsWith('/projetos.html') && new URL(document.referrer).origin===location.origin) {
    back.href=document.referrer;
    back.onclick=e=>{
      if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&history.length>1){e.preventDefault();history.back()}
    };
  }
  $('#kind').textContent=p.category || (p.section==='interiores'?'Interiores':'Arquitetônico');
  title($('h1'),p);
  $('.story').textContent=p.description;
  $('.story').hidden=!p.description;
  if(p.description)$('meta[name=description]').content=p.description;
  const [video]=await optionalMedia(videoId(p.key));
  film(p,video);
  gallery(p);
  $('.go-photos').append(icon('down'));
  $('.go-photos').onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    history.replaceState(history.state,'','#galeria');
    $('#galeria').scrollIntoView({behavior:motion.matches?'instant':'smooth'});
  };
  if(location.hash==='#galeria')$('#galeria').scrollIntoView({behavior:'instant'});
  if(other){
    const link=$('.following');
    link.hidden=false;
    link.href=path(other);
    surface(link,other);
    title($('.following-title'),other);
    $('.following-title').append(icon('arrow'));
  }
}

function applyPortfolioContent(isIndex,items,resolve,defaults) {
  // Os dois documentos têm o mesmo cabeçalho, chamada final e rodapé.
  const shared=/^(text|attr|image):body>(header|nav|footer|main>section:nth-of-type\(3\))>/;
  applyPageOverrides(document,isIndex ? items : items.filter(item=>shared.test(item?.key)));
  for(const img of all('header img,footer img')) {
    const src=img.getAttribute('src');
    if(src.startsWith('assets/'))img.dataset.cmsSource=src;
    img.src=resolve(src);
  }
  const hero=$('.atlas-scene img');
  if(hero?.hasAttribute('src'))defaults[0]=resolve(hero.getAttribute('src'));
  const key=hero && imagePositionKey(hero);
  let positions=items;
  function position(img) {
    if(img.closest('.atlas-scene')) {
      if(img.src!==defaults[0])return;
      img.dataset.azoPositionKey=key;
      img.dataset.cmsSource=hero.dataset.original;
    }
    applyImagePositionItems(img,positions);
  }
  function updateImagePositions(next) {
    positions=next;
    all('header img,footer img,.atlas-scene img').forEach(position);
  }
  updateImagePositions(items);
  if(editor)window.AZO_CMS={imagePositionsReady:true,updateImagePositions};
  return position;
}

try {
  const isIndex=!!$('.atlas-hero');
  const [{groups,items,resolve,defaults},background]=await Promise.all([
    catalog(), isIndex ? optionalMedia(BACKGROUND) : []
  ]);
  const position=applyPortfolioContent(isIndex,items,resolve,defaults);
  if(isIndex){
    overview(groups,slidesFor(background,defaults,publicUrl).map(slide=>slide.url),position);
  }else await detail(groups);
  all('.cta [data-rise]').forEach(reveal);
} catch (e) {
  console.error('[AZO] Portfólio indisponível',e);
  showMessage('Não foi possível carregar os projetos.','Tentar novamente',location.href);
} finally {
  document.documentElement.dataset.cmsReady='true';
  window.dispatchEvent(new Event('azo:cms-ready'));
  const opening=$('#abertura-azo');
  const ready=()=>{
    if(!opening.hidden && !opening.classList.contains('saindo'))return;
    document.body.classList.add('loaded');
    watch.disconnect();
  };
  const watch=new MutationObserver(ready);
  watch.observe(opening,{attributes:true,attributeFilter:['hidden','class']});
  ready();
}
