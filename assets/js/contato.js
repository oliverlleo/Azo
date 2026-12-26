import {applyPageOverrides} from './cms-core.js';
import {applyImagePositionItems} from './image-position.mjs';

const $=(selector,root=document)=>root.querySelector(selector);
const all=(selector,root=document)=>[...root.querySelectorAll(selector)];
const form=$('#lead-form'), steps=all('.form-step',form);
const editor=document.documentElement.dataset.azoPreviewPage==='contato' ||
  new URLSearchParams(location.search).has('ve3');
form.addEventListener('submit',event=>event.preventDefault());
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const svgNS='http://www.w3.org/2000/svg';
const drawing={
  arrow:['M3 12H21','M14 5l7 7-7 7'],
  diagonal:['M5 19 19 5','M6 5h13v13'],
  back:['M21 12H3','M10 5l-7 7 7 7'],
  chevron:['M5 9l7 7 7-7'],
  message:['M3 21l1.29-4.52A9.3 9.3 0 1 1 7.53 20L3 21Z','M8.2 7.2c.26-.13.65-.12.89.24l1.1 2.06c.12.3.06.54-.1.76l-.73.91a7.96 7.96 0 0 0 3.68 3.46l.9-1.15c.18-.22.5-.25.76-.14l2.12 1c.44.2.4.5.34.87-.19 1.31-1.36 2.04-2.83 1.82-2.99-.49-6.26-3.26-7.28-6.34-.51-1.37-.11-2.73 1.15-3.49Z'],
  mail:['M2 5h20v14H2Z','M2.5 5.5 12 13l9.5-7.5','m2.4 18.6 6.8-7.35m12.4 7.35-6.8-7.35'],
  place:['M12 22C9 18 4.2 14.1 4.2 9.7a7.8 7.8 0 1 1 15.6 0C19.8 14.1 15 18 12 22Z','M15 9.7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],
  person:['M4 21c0-4.7 3.65-7 8-7s8 2.3 8 7','M16.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0Z'],
  phone:['M5.2 3h3.4l2 5.1-2.3 2.4a13.9 13.9 0 0 0 5.3 5.3l2.5-2.4 5 2v3.4c0 1.4-1 2.4-2.4 2.2C10.7 20.4 3.6 13 3 5.4 2.9 4 3.8 3 5.2 3Z']
};
function icon(key){
  const svg=document.createElementNS(svgNS,'svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('line','line-'+key);
  for(const d of drawing[key]){
    const path=document.createElementNS(svgNS,'path');
    path.setAttribute('d',d);
    path.setAttribute('pathLength','1');
    svg.append(path);
  }
  return svg;
}
function el(tag,cls,text=''){
  const element=document.createElement(tag);
  element.className=cls;
  element.textContent=text;
  return element;
}
function accent(heading,ending){
  const last=heading.lastChild;
  if(last?.nodeType!==Node.TEXT_NODE)return;
  const start=ending?last.textContent.lastIndexOf(ending):0;
  if(start<0)return;
  const part=last.splitText(start);
  part.replaceWith(el('em','',part.textContent));
}
async function readContact(paths){
  const {supabase}=await import('./firebase-config.js');
  return Promise.all([
    supabase.from('site_pages').select('items').eq('id','contato').maybeSingle(),
    supabase.from('assets').select('path,url').in('path',[...new Set(paths)])
  ]);
}
async function loadContact(){
  const imgs=all('.brand img,.garden img,.footer-logo');
  const paths=imgs.map(img=>img.getAttribute('src').replace(/^\.\.\//,''));
  // Libera o formulário mesmo quando a conexão com o painel está indisponível.
  let timer;
  const deadline=new Promise((_,reject)=>{timer=setTimeout(reject,5200)});
  const [page,assets]=await Promise.race([readContact(paths),deadline]).finally(()=>clearTimeout(timer));
  if(page.error||assets.error)console.warn('[AZO] Parte do conteúdo foi carregada da versão local.');
  const items=page.data?.items||[];
  const media=new Map((assets.data||[]).map(asset=>[asset.path,asset.url]));
  applyPageOverrides(document,items);
  imgs.forEach((img,i)=>{
    const path=paths[i];
    img.dataset.cmsSource=path;
    img.addEventListener('error',()=>{img.src=new URL('../../'+path,import.meta.url).href},{once:true});
    if(media.get(path))img.src=media.get(path);
  });
  const updateImagePositions=next=>imgs.forEach(img=>applyImagePositionItems(img,next));
  updateImagePositions(items);
  if(editor)window.AZO_CMS={imagePositionsReady:true,updateImagePositions};
}

function setupContacts(){
  const direct=$('.direct');
  const [whats,email]=all('a',direct);
  const [wLabel,eLabel,city,address]=all('p',direct);
  const title=$('h2',direct);
  if(title.textContent.trim()==='Vamos conversar?')title.classList.add('sr-only');
  const quick=$('.quick-chat');
  if(quick.href==='https://wa.me/5515997180355')quick.href=whats.href;
  if(!editor)quick.replaceChildren(el('span','',quick.textContent));
  quick.prepend(icon('message'));
  quick.append(icon('diagonal'));
  // O editor identifica cada texto pelo caminho e índice no HTML original.
  // Mantém os nós de endereço, links e títulos intactos dentro da prévia do painel.
  if(editor)return;
  for(const a of all('a[href="contato.html"],a[href="../contato.html"]')){
    a.href='#lead-form';
    a.addEventListener('click',event=>{
      if(event.ctrlKey||event.shiftKey||event.metaKey||event.altKey)return;
      event.preventDefault();
      form.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
      $('.active input,.active select',form)?.focus({preventScroll:true});
    });
  }
  const map=el('a','');
  const [street,office]=[...address.childNodes]
    .filter(node=>node.nodeType===Node.TEXT_NODE)
    .map(node=>node.textContent.trim()).filter(Boolean);
  map.target='_blank';map.rel='noopener noreferrer';
  map.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([street,city.textContent.trim()].join(', '));
  const items=el('div','direct-links');
  const entries=[
    [whats,wLabel,'message',whats.textContent.replace(/↗/g,'').trim()],
    [email,eLabel,'mail',email.textContent.trim()],
    [map,city,'place',street]
  ];
  for(const [link,label,key,value] of entries){
    const text=el('span','link-text');
    text.append(el('span','link-label',label.textContent),el('span','link-value',value));
    if(link===map&&office)text.append(el('span','office',office));
    link.replaceChildren(icon(key),text,icon('diagonal'));
    items.append(link);
  }
  direct.replaceChildren($('.eyebrow',direct),title,items);
  $('.contact-layout').prepend(form);
  return whats.href;
}
function setupForm(whatsHref){
  let step=0;
  const bars=all('.form-progress span');
  const fields=all('input,textarea,select',form);
  const symbols={nome:'person',whats:'phone',email:'mail'};
  if(editor){
    document.body.classList.add('contact-editor');
    steps.forEach(s=>s.classList.add('active'));
  }
  for(const input of fields){
    const row=input.closest('.field');
    const label=$('label',row);
    const mark=symbols[input.id];
    if(mark)row.append(icon(mark));
    if(input.tagName==='SELECT')row.append(icon('chevron'));
    if(editor)continue;
    if(input.id==='situacao')label.append(el('small','',' (opcional)'));
    const error=el('span','error');
    error.id='error-'+input.id;
    error.hidden=true;
    error.setAttribute('role','alert');
    row.append(error);
    input.setAttribute('aria-describedby',error.id);
    const update=()=>{
      row.classList.toggle('filled',!!input.value);
      input.removeAttribute('aria-invalid');
      error.hidden=true;
    };
    input.addEventListener('input',update);
    input.addEventListener('change',update);
    window.addEventListener('pageshow',update);
    update();
  }
  const advance=$('.form-next');
  const back=$('.form-back');
  const submit=$('button[type=submit]',form);
  for(const [button,arrow] of [[advance,'arrow'],[back,'back'],[submit,'diagonal']]){
    button.textContent=button.textContent.replace(/[←→↗]/g,'').trim();
    if(button===back)button.prepend(icon(arrow));else button.append(icon(arrow));
  }
  if(editor)return;
  accent($('h2',steps[0]),'com a gente?');
  accent($('h2',steps[1]),'seu projeto?');
  function show(to,focus=true){
    step=to;
    form.dataset.step=String(to+1);
    steps.forEach((s,i)=>{
      s.hidden=to!==i;
      s.classList.toggle('active',to===i);
      bars[i].classList.toggle('active',i<=to);
    });
    if(!focus)return;
    $('h2',steps[to]).focus({preventScroll:true});
    const rect=form.getBoundingClientRect();
    if(rect.top<90 || rect.bottom>innerHeight-8){
      form.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
    }
  }
  function validate(index){
    for(const input of all('input,textarea,select',steps[index])){
      const value=input.value.trim();
      let message='';
      if(input.required&&!value)message=input.tagName==='SELECT'?'Escolha uma opção.':'Preencha este campo.';
      else if(input.id==='whats' && (!/^[+\d\s().-]+$/.test(value)||!/^\d{8,15}$/.test(value.replace(/\D/g,''))))message='Confira o telefone e inclua o DDD.';
      else if(input.type==='email' && !input.validity.valid)message='Confira o endereço de e-mail.';
      if(message){
        if(step!==index)show(index);
        const error=$('#error-'+input.id);
        error.textContent=message;
        error.hidden=false;
        input.setAttribute('aria-invalid','true');
        input.focus();
        return false;
      }
    }
    return true;
  }
  advance.onclick=()=>{if(validate(0))show(1)};
  back.onclick=()=>show(0);
  form.addEventListener('submit',()=>{
    if(step===0){advance.click();return}
    if(!validate(0)||!validate(1))return;
    const lines=['Olá, equipe AZO! Gostaria de conversar sobre um projeto.',''];
    for(const [key,value] of new FormData(form))if(value.trim())lines.push(key+': '+value.trim());
    let url;
    try{url=new URL(whatsHref)}catch{/* O endereço pode ter sido alterado no painel. */}
    if(url?.protocol!=='https:'||!['wa.me','api.whatsapp.com','web.whatsapp.com'].includes(url.hostname)){
      if(!$('.unavailable',form))form.append(el('p','unavailable','O link do WhatsApp está indisponível. Use o e-mail da equipe abaixo.'));
      return;
    }
    url.searchParams.set('text',lines.join('\n'));
    window.open(url.href,'_blank','noopener,noreferrer');
  });
  show(0,false);
}

function motion(){
  const opening=$('#abertura-azo');
  const start=()=>{
    if(!opening.hidden && !opening.classList.contains('saindo'))return;
    document.body.classList.add('ready');
    observer.disconnect();
  };
  const observer=new MutationObserver(start);
  observer.observe(opening,{attributes:true,attributeFilter:['class','hidden']});
  start();
  const reveal=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){
      entry.target.classList.add('seen');
      reveal.disconnect();
    }
  },{threshold:.12});
  reveal.observe($('.direct'));
}

try {
  await loadContact().catch(()=>console.warn('[AZO] Usando o conteúdo local de Contato.'));
  if(!editor)accent($('.intro h1'));
  setupForm(setupContacts());
  motion();
} finally {
  document.documentElement.dataset.cmsReady='true';
  window.dispatchEvent(new Event('azo:cms-ready'));
}
