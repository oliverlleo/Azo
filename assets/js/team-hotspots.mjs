// Coordinates belong to the original photograph, not to the visible crop.
import {computedPosition,cropTravel} from './image-position.mjs';
export const TEAM_SELECTOR='.about-media>img,.inner-hero__media>img';
export const HOTSPOT_KEY='team-photo-identifiers';
const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
export function isTeamPhoto(img){return !!img?.matches(TEAM_SELECTOR)&&(/(?:^|\/)team\.webp(?:$|[?#])/i.test(img.dataset.cmsSource||img.getAttribute('src')||'')||img.hasAttribute('data-azo-team-photo'))}
export function photoSource(img){return new URL(img.getAttribute('src')||img.currentSrc,img.ownerDocument.baseURI).href}
export function normalizeHotspots(value){
 if(!Array.isArray(value))return [];
 return value.slice(0,30).filter(r=>r&&typeof r.id==='string'&&typeof r.name==='string'&&[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=1.00001&&r.y+r.h<=1.00001).map(r=>({id:r.id.slice(0,80),name:r.name.trim().slice(0,80),role:typeof r.role==='string'?r.role.trim().slice(0,100):'',x:r.x,y:r.y,w:r.w,h:r.h}));
}
export function readHotspots(items,img){const item=items.find(i=>i.key===HOTSPOT_KEY&&i.type==='image-hotspot');return item?.value?.source===photoSource(img)?normalizeHotspots(item.value.areas):[]}
export function nextHotspotItems(items,img,areas){return [...items.filter(i=>i.key!==HOTSPOT_KEY),...(areas.length?[{key:HOTSPOT_KEY,type:'image-hotspot',value:{source:photoSource(img),areas:normalizeHotspots(areas)}}]:[])]}
export function photoGeometry(img){
 const r=img.getBoundingClientRect(),w=img.clientWidth,h=img.clientHeight;
 if(!w||!h||!img.naturalWidth||!img.naturalHeight||!r.width||!r.height)return null;
 const css=img.ownerDocument.defaultView.getComputedStyle(img),[px,py]=computedPosition(img),[tx,ty]=cropTravel(w,h,img.naturalWidth,img.naturalHeight,css.objectFit);
 const sx=r.width/w,sy=r.height/h;
 return {left:r.left+tx*px/100*sx,top:r.top+ty*py/100*sy,width:(w-tx)*sx,height:(h-ty)*sy,clip:r};
}
export function photoPoint(g,x,y){return {x:clamp((x-g.left)/g.width),y:clamp((y-g.top)/g.height)}}
export function visibleArea(g,a){
 const l=Math.max(g.clip.left,g.left+a.x*g.width),t=Math.max(g.clip.top,g.top+a.y*g.height),r=Math.min(g.clip.right,g.left+(a.x+a.w)*g.width),b=Math.min(g.clip.bottom,g.top+(a.y+a.h)*g.height);
 return r>l&&b>t?{left:l,top:t,width:r-l,height:b-t}:null;
}
export function changeArea(a,mode,dx,dy){
 const min=.015;
 if(mode==='move')return {...a,x:clamp(a.x+dx,0,Math.max(0,1-a.w)),y:clamp(a.y+dy,0,Math.max(0,1-a.h))};
 let l=a.x,t=a.y,r=a.x+a.w,b=a.y+a.h;
 if(mode.includes('w'))l=clamp(l+dx,0,r-min);
 if(mode.includes('e'))r=clamp(r+dx,l+min,1);
 if(mode.includes('n'))t=clamp(t+dy,0,b-min);
 if(mode.includes('s'))b=clamp(b+dy,t+min,1);
 return {...a,x:l,y:t,w:r-l,h:b-t};
}
let cleanup=()=>{};
export function renderTeamHotspots(doc,items){
 cleanup();cleanup=()=>{};
 const img=[...doc.querySelectorAll(TEAM_SELECTOR)].find(isTeamPhoto);
 if(!img)return;
 img.setAttribute('data-azo-team-photo','');
 if(doc.documentElement.dataset.azoPreviewPage)return; // editor owns the interaction layer
 const rows=readHotspots(items,img).filter(a=>a.name);
 if(!rows.length)return;
 const host=img.closest('.about-media,.inner-hero');
 if(!host)return;
 const style=doc.createElement('style');
 style.textContent=`
  .azo-team-hotspots {position:absolute;inset:0;z-index:1;pointer-events:none}
  .about-media>.azo-team-hotspots,.inner-hero>.azo-team-hotspots {z-index:3}
  .azo-team-hotspots button {position:absolute;pointer-events:auto;cursor:pointer;background:transparent;border:0;border-radius:10px;padding:0;touch-action:manipulation}
  .azo-team-hotspots button:focus-visible {outline:2px solid #f9f6ef;outline-offset:-3px}
  .azo-team-label[hidden],.azo-team-label [hidden],.azo-team-hotspots button[hidden] {display:none!important}
  .azo-team-label {
    position:absolute;pointer-events:none;z-index:2;
    display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;column-gap:9px;
    width:max-content;max-width:min(22rem,calc(100% - 28px));padding:10px 18px 10px 15px;
    color:#203d44;background:#f9f6ef;border:1px solid #ffffff80;border-radius:26px;
    box-shadow:0 4px 18px rgb(24 34 32 / 14%),0 1px 4px rgb(24 34 32 / 5%);
    text-align:left;overflow-wrap:anywhere
  }
  .azo-team-label::before {content:"✦";grid-row:1/3;color:#9b5029;font:400 15px/1 Georgia,serif}
  .azo-team-label strong {font:400 19px/1.14 Georgia,"Times New Roman",serif;letter-spacing:-.03em}
  .azo-team-label small {font:400 11px/1.35 Montserrat,Arial,sans-serif;color:#845033;margin-top:3px}
  @media (max-width:680px) {
    .azo-team-label {padding:8px 14px 8px 12px;column-gap:7px;border-radius:21px}
    .azo-team-label::before {font-size:13px}
    .azo-team-label strong {font-size:17px}
  }
  @media (prefers-reduced-motion:no-preference) {
    .azo-team-label {animation:azo-name-in .24s cubic-bezier(.22,1,.36,1) both}
    @keyframes azo-name-in {from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
  }`;
 doc.head.append(style);
 const layer=doc.createElement('div');layer.className='azo-team-hotspots';layer.setAttribute('data-cms-ignore','');
 const label=doc.createElement('div');label.className='azo-team-label';label.hidden=true;label.id='azo-team-person-label';label.setAttribute('role','tooltip');
 const name=doc.createElement('strong'),role=doc.createElement('small');label.append(name,role);
 let current=null,pinned=false,raf=0;
 const entries=rows.map(a=>{
  const button=doc.createElement('button');button.type='button';button.setAttribute('aria-label',a.name+(a.role?', '+a.role:''));button.setAttribute('aria-expanded','false');
  const entry={a,button};
  button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!pinned)show(entry,false)});
  button.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!pinned)hide()});
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))show(entry,false)});
  button.addEventListener('blur',()=>{if(!pinned)hide()});
  let pointerType='';button.addEventListener('pointerdown',e=>{pointerType=e.pointerType});
  button.addEventListener('click',e=>{const pin=e.detail===0||pointerType!=='mouse';if(current===entry&&pinned&&pin)hide();else show(entry,pin)});
  layer.append(button);return entry;
 });
 layer.append(label);host.append(layer);
 function hide(){if(current)current.button.setAttribute('aria-expanded','false');current=null;pinned=false;label.hidden=true}
 function show(e,pin){if(current)current.button.setAttribute('aria-expanded','false');current=e;pinned=pin;name.textContent=e.a.name;role.textContent=e.a.role;role.hidden=!e.a.role;label.hidden=false;e.button.setAttribute('aria-expanded','true');layout()}
 function layout(){
  const g=photoGeometry(img),h=layer.getBoundingClientRect();if(!g||!h.width||!h.height)return;
  const sx=layer.clientWidth/h.width,sy=layer.clientHeight/h.height;
  for(const e of entries){
   const p=visibleArea(g,e.a);e.button.hidden=!p;if(!p){if(current===e)hide();continue}
   Object.assign(e.button.style,{left:(p.left-h.left)*sx+'px',top:(p.top-h.top)*sy+'px',width:p.width*sx+'px',height:p.height*sy+'px'});
  }
  if(current&&!label.hidden){
   const b=current.button,w=layer.clientWidth,h=layer.clientHeight;
   const pad=w<470?12:18,center=b.offsetLeft+b.offsetWidth/2;
   const last=h-label.offsetHeight-pad,below=b.offsetTop+b.offsetHeight+8;
   // Keep full-length portraits aligned at the base. Small markers can use space above.
   const top=below>last && b.offsetHeight<h/2 ? b.offsetTop-label.offsetHeight-8 : below;
   label.style.left=clamp(center-label.offsetWidth/2,pad,w-label.offsetWidth-pad)+'px';
   label.style.top=clamp(top,pad,last)+'px';
  }
 }
 // Track the crop even during the existing hero breathing animation.
 const win=doc.defaultView;const tick=()=>{layout();raf=win.requestAnimationFrame(tick)};
 const observer=new win.IntersectionObserver(es=>{if(es[0]?.isIntersecting){if(!raf)tick()}else{win.cancelAnimationFrame(raf);raf=0;hide()}});
 observer.observe(host);
 const outside=e=>{if(!e.target.closest('.azo-team-hotspots button'))hide()};
 const key=e=>{if(e.key==='Escape')hide()};
 doc.addEventListener('pointerdown',outside);doc.addEventListener('keydown',key);
 cleanup=()=>{observer.disconnect();win.cancelAnimationFrame(raf);doc.removeEventListener('pointerdown',outside);doc.removeEventListener('keydown',key);layer.remove();style.remove()};
}
