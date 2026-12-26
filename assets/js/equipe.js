import { TEAM_ID, GROUP_PHOTO, TEAM_INTERVAL, readTeam, portraitURL, findMember, teamLabel } from './team-members.mjs';
import { supabase, supabaseConfig } from './firebase-config.js';
import { applyPageOverrides } from './cms-core.js';
import { applyImagePositionItems } from './image-position.mjs';
import { readHotspots, photoGeometry, visibleArea } from './team-hotspots.mjs?v=20261226-team';

const $ = (selector,root=document)=>root.querySelector(selector);
const all = (selector,root=document)=>[...root.querySelectorAll(selector)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 760px)');
const area = $('#equipe');
const team = $('.group-photo img');
const number = i => String(i).padStart(2,'0');

function el(tag,cls='',text='') {
  const item=document.createElement(tag);
  item.className=cls;
  item.textContent=text;
  return item;
}
function italicFrom(heading,start) {
  const end=heading.lastChild;
  if(end?.nodeType!==Node.TEXT_NODE || start<0)return;
  const fragment=end.splitText(start);
  fragment.replaceWith(el('em','',fragment.textContent));
}

const editor=document.documentElement.dataset.azoPreviewPage==='sobre';
const assetURL=path=>new URL('../../'+path,import.meta.url).href;
const storageURL=path=>supabase.storage.from(supabaseConfig.bucket).getPublicUrl(path).data.publicUrl;
let members=[];

async function loadContent() {
  const [assets,pages]=await Promise.all([
    supabase.from('assets').select('path,url').in('path',[GROUP_PHOTO,'assets/images/logo-azo.png']),
    supabase.from('site_pages').select('id,items').in('id',['sobre','index',TEAM_ID])
  ]);
  if(assets.error||pages.error)console.warn('Algumas informações da AZO estão indisponíveis.');
  const media=new Map((assets.data||[]).map(item=>[item.path,item.url]));
  const items=id=>pages.data?.find(p=>p.id===id)?.items;
  const about=items('sobre')||[];
  applyPageOverrides(document,about);
  const images=all('header img,.group-photo img,footer img');
  for(const img of images){
    const path=img.getAttribute('src').replace(/^\.\.\//,'');
    if(path.startsWith('assets/')){
      img.dataset.cmsSource=path;
      img.src=media.get(path)||assetURL(path);
    }
  }
  const updateImagePositions=next=>images.forEach(img=>applyImagePositionItems(img,next));
  updateImagePositions(about);
  if(editor)window.AZO_CMS={imagePositionsReady:true,updateImagePositions};
  // Não mostrar integrantes que o painel já removeu se a consulta falhar.
  if(pages.error)return;
  members=readTeam(items(TEAM_ID));
  for(const member of members)member.src=portraitURL(member,storageURL);
  if(editor)return;
  const markers=readHotspots(about,team);
  const saved=markers.length ? markers : readHotspots(items('index')||[],team);
  for(const mark of saved){
    const person=findMember(mark,members);
    if(person)person.area=mark;
  }
}

function carousel() {
  if(!members.length)return;
  const multiple=members.length>1;
  area.hidden=$('.meet').hidden=false;
  area.classList.toggle('solo',!multiple);
  area.classList.toggle('long-bio',members.some(m=>m.bio.length>350 || m.bio.split('\n').length>3));
  const pause=$('.toggle-play');
  const portraits=$('.portraits');
  const bios=$('.bios');
  const short = matchMedia('(hover: hover) and (pointer: fine)');
  let index=0, paused=motion.matches || editor || !multiple, inView=false, reading=false, touching=false;
  const progress=$('.timer').animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:TEAM_INTERVAL,fill:'both'});
  progress.pause();
  function sync() {
    const playing=multiple && !editor && inView && !paused && !reading && !touching && !document.hidden;
    if (playing && progress.playState!=='running') progress.play();
    if (!playing) progress.pause();
    pause.classList.toggle('paused',paused);
    pause.setAttribute('aria-label',paused?'Reproduzir apresentação':'Pausar apresentação');
    pause.title=pause.getAttribute('aria-label');
    bios.setAttribute('aria-live',paused?'polite':'off');
  }
  function show(to,manual=true) {
    if(manual)paused=true;
    if(!multiple)to=0;
    const next=(to+members.length)%members.length;
    area.style.setProperty('--dir',next===(index+1)%members.length?1:-1);
    index=next;
    area.dataset.member=members[index].key;
    bios.setAttribute('aria-live',paused?'polite':'off');
    const strip=$('.picks');
    if(strip.scrollWidth>strip.clientWidth){
      const target=members[index].button;
      strip.scrollLeft=target.offsetLeft-(strip.clientWidth-target.offsetWidth)/2;
    }
    progress.currentTime=0;
    $('.count span').textContent=number(index+1);
    members.forEach((person,i)=>{
      const active=index===i;
      person.photo.classList.toggle('active',active);
      person.copy.classList.toggle('active',active);
      person.copy.setAttribute('aria-hidden',String(!active));
      person.button.setAttribute('aria-pressed',String(active));
    });
    sync();
  }
  function goTo(i) {
    show(i);
    area.focus({preventScroll:true});
    area.scrollIntoView({block:mobile.matches?'start':'center',behavior:motion.matches?'instant':'smooth'});
  }
  const photoBox=$('.group-photo');
  members.forEach((person,i)=>{
    const {key,name,role,bio}=person;
    const photo=el('img','portrait');
    photo.style.objectPosition=person.x+'% '+person.y+'%';
    photo.alt='';
    photo.draggable=false;
    photo.src=person.src;
    portraits.append(photo);
    const copy=el('article','profile');
    copy.append(el('h2',name.length>14?'long-name':'',name),el('p','role',role));
    if(bio)copy.append(el('p','bio',bio));
    bios.append(copy);
    const button=el('button','pick');
    button.type='button';
    button.setAttribute('aria-label','Conhecer '+name);
    button.title=name;
    button.dataset.member=key;
    const thumbnail=photo.cloneNode();
    thumbnail.className='';
    button.append(thumbnail);
    button.onclick=()=>show(i);
    $('.picks').append(button);
    Object.assign(person,{photo,copy,button});
    if(person.area) {
      const target=el('button','group-target');
      target.type='button';
      target.setAttribute('aria-label','Ver perfil de '+name+' · '+role);
      target.append(el('span','',teamLabel(person.area,person)));
      target.onclick=()=>goTo(i);
      photoBox.append(target);
      person.target=target;
    }
  });
  function alignTargets() {
    const g=photoGeometry(team);
    const bounds=photoBox.getBoundingClientRect();
    members.forEach(({target,area})=>{
      if(!target)return;
      const region=g && visibleArea(g,area);
      target.hidden=!region;
      if(region)Object.assign(target.style,{
        left:(region.left-bounds.left)+'px', top:(region.top-bounds.top)+'px',
        width:region.width+'px', height:region.height+'px'
      });
    });
  }
  new ResizeObserver(alignTargets).observe(photoBox);
  team.addEventListener('load',alignTargets);
  team.addEventListener('error',()=>{
    all('.group-target').forEach(target=>target.remove());
    if(team.src!==assetURL(GROUP_PHOTO))team.src=assetURL(GROUP_PHOTO);
  },{once:true});
  mobile.addEventListener('change',alignTargets);
  alignTargets();
  $('.count span:last-child').textContent=number(members.length);
  $('.next').onclick=()=>show(index+1);
  $('.prev').onclick=()=>show(index-1);
  pause.onclick=()=>{paused=!paused;sync()};
  area.addEventListener('keydown',e=>{
    if(!multiple)return;
    if(e.key!=='ArrowLeft' && e.key!=='ArrowRight')return;
    e.preventDefault();
    show(index+(e.key==='ArrowLeft'?-1:1));
    if(e.target.matches('.pick'))members[index].button.focus({preventScroll:true});
  });
  let start=null;
  area.addEventListener('touchstart',e=>{
    touching=true;
    start=e.touches.length===1 && !e.target.closest('button') ? e.touches[0] : null;
    sync();
  },{passive:true});
  area.addEventListener('touchend',e=>{
    if(start){
      const last=e.changedTouches[0];
      const x=last.clientX-start.clientX, y=last.clientY-start.clientY;
      if(Math.abs(x)>45 && Math.abs(x)>Math.abs(y)*1.3)show(index+(x<0?1:-1));
    }
    start=null;
    touching=false;
    sync();
  },{passive:true});
  area.addEventListener('touchcancel',()=>{touching=false;start=null;sync()});
  let grabbed=null;
  portraits.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'||e.button!==0)return;
    grabbed=e.clientX;
    portraits.setPointerCapture(e.pointerId);
    portraits.classList.add('moving');
    touching=true;
    sync();
  });
  portraits.addEventListener('pointermove',e=>{
    if(grabbed===null)return;
    const delta=e.clientX-grabbed;
    portraits.style.setProperty('--shift',Math.max(-15,Math.min(15,delta/5))+'px');
  });
  portraits.addEventListener('pointerup',e=>{
    if(grabbed===null)return;
    const dx=e.clientX-grabbed;
    if(Math.abs(dx)>36)show(index+(dx<0?1:-1));
  });
  portraits.addEventListener('lostpointercapture',()=>{
    grabbed=null;
    portraits.classList.remove('moving');
    portraits.style.removeProperty('--shift');
    touching=false;
    sync();
  });
  bios.addEventListener('pointerenter',()=>{reading=short.matches;sync()});
  bios.addEventListener('pointerleave',()=>{reading=false;sync()});
  area.addEventListener('focusin',e=>{
    if(e.target.matches('button:focus-visible')){paused=true;sync()}
  });
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',()=>{paused=motion.matches;sync()});
  progress.onfinish=()=>show(index+1,false);
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    sync();
  },{rootMargin:'-15% 0px -12% 0px',threshold:.3}).observe(area);
  show(0,false);
}
function reveal() {
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      entry.target.classList.add('in-view');
      observer.unobserve(entry.target);
    }
  },{rootMargin:'0px 0px -4% 0px'});
  all('.people,.approach-label,.approach-copy>h2,.approach-copy>p,.feature-list,.cta-inner').forEach(item=>{
    item.classList.add('enter');
    observer.observe(item);
  });
  const opening=$('#abertura-azo');
  const done=()=>{
    if(!opening.hidden && !opening.classList.contains('saindo'))return;
    document.body.classList.add('ready');
    watch.disconnect();
  };
  const watch=new MutationObserver(done);
  watch.observe(opening,{attributes:true,attributeFilter:['hidden','class']});
  done();
}
try {
  await loadContent().catch(()=>console.warn('Não foi possível carregar os dados da equipe.'));
  if(!editor){
    italicFrom($('.lead h1'),0);
    const heading=$('.approach h2');
    italicFrom(heading,heading.textContent.indexOf('o que acontece'));
    italicFrom($('.cta h2'),0);
  }
  carousel();
  reveal();
  if(!editor && !area.hidden && location.hash==='#equipe'){
    requestAnimationFrame(()=>area.scrollIntoView({block:'start',behavior:'instant'}));
  }
} finally {
  document.documentElement.dataset.cmsReady='true';
  window.dispatchEvent(new Event('azo:cms-ready'));
}
