import {validateEditorLink} from '../assets/js/site-links.mjs';
import {isExtra,isGalleryPhoto} from '../assets/js/home-gallery.mjs';
import {mountTeamIdentification} from './visual-editor-team-hotspots.js?v=write-2';
import { auth, db, storage } from '../assets/js/firebase-config.js';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js';
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-storage.js';
import { assetDocId } from '../assets/js/cms-core.js';
import { mountImagePositioning } from './visual-editor-image-position.js?v=write-2';
import { previewPoint } from './visual-editor-responsive.js?v=20261125-responsive';

const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let selected=null, wiredGlass=null;

function toast(message,type='success'){
 const stack=$('#toast-stack');if(!stack)return alert(message);
 const el=document.createElement('div');el.className=`toast ${type}`;el.innerHTML=`<b>${type==='error'?'!':'✓'}</b><span>${esc(message)}</span>`;stack.appendChild(el);setTimeout(()=>el.remove(),3500);
}
function pageId(){return $('#ve3-page')?.value||'index';}
function pageLabel(){return $('#ve3-page')?.selectedOptions?.[0]?.textContent||'Página do site';}
function frameDoc(){return $('#ve3-frame')?.contentDocument||null;}
function point(e){return previewPoint(e)||{x:0,y:0};}

function pathOf(el,root){const parts=[];for(let n=el;n&&n.nodeType===1;n=n.parentElement){let p=n.tagName.toLowerCase(),par=n.parentElement;if(par){const same=[...par.children].filter(c=>c.tagName===n.tagName);if(same.length>1)p+=`:nth-of-type(${same.indexOf(n)+1})`;}parts.unshift(p);if(n===root)break;}return parts.join('>');}
function textKey(node,docu){const p=node?.parentElement;if(!p)return'';const i=[...p.childNodes].filter(n=>n.nodeType===3).indexOf(node);return`text:${pathOf(p,docu.body)}::${i}`;}
function hrefKey(a,docu){return`attr:${pathOf(a,docu.body)}::href`;}

function textNodeAt(docu,x,y){
 try{
  if(typeof docu.caretPositionFromPoint==='function'){const p=docu.caretPositionFromPoint(x,y),n=p?.offsetNode;if(n?.nodeType===3&&n.nodeValue?.trim())return n;}
  if(typeof docu.caretRangeFromPoint==='function'){const r=docu.caretRangeFromPoint(x,y),n=r?.startContainer;if(n?.nodeType===3&&n.nodeValue?.trim())return n;}
 }catch(_){ }
 return null;
}
function projectManaged(el){return Boolean(el?.closest('.project-info__name,.project-info__meta,.portfolio-card[data-gallery] h3,.portfolio-card[data-gallery] .portfolio-card__text div span,[data-cms-project] h3,[data-cms-project] .portfolio-card__text div span'));}
function blockRoot(node){const p=node?.parentElement;if(!p)return null;return p.closest('a,button,[role="button"],h1,h2,h3,h4,p,blockquote,figcaption,label,.hero__kicker,.hero__copy,.section-title,.section-copy')||p;}
function textsInBlock(node){const root=blockRoot(node);if(!root)return[node];const docu=root.ownerDocument,NF=docu.defaultView.NodeFilter,w=docu.createTreeWalker(root,NF.SHOW_TEXT,{acceptNode(n){if(!n.nodeValue?.trim()||n.parentElement?.closest('svg,script,style,noscript'))return NF.FILTER_REJECT;return NF.FILTER_ACCEPT;}}),out=[];let n;while((n=w.nextNode()))out.push(n);return out.length?out.slice(0,30):[node];}

function assetPath(img){const src=img?.dataset?.cmsSource||img?.getAttribute('src')||'';if(src.startsWith('assets/'))return src;if(src.startsWith('../assets/'))return src.slice(3);try{return decodeURIComponent(new URL(src,location.href).pathname).match(/(assets\/images\/.*)$/)?.[1]||'';}catch{return'';}}
function imageName(path,img,index=0){const m=path.match(/assets\/images\/projects\/([a-z]+)-(\d+)(-sm)?\.webp$/i);if(m)return`Casa ${m[1].toUpperCase()} — foto ${Number(m[2])}${m[3]?' — celular':''}`;if(isGalleryPhoto(path))return 'Abertura · Foto '+String(index+1).padStart(2,'0');if(path.includes('hero'))return`Imagem do topo — cena ${index+1}`;if(path.includes('service-architecture'))return'Imagem do serviço Projeto arquitetônico';if(path.includes('service-interiors'))return'Imagem do serviço Interiores';if(path.includes('service-build'))return'Imagem do serviço Gestão de obras';if(path.includes('project-feature'))return'Imagem de destaque dos projetos';if(path.includes('team'))return'Foto da equipe';if(path.includes('about'))return'Imagem da seção Sobre a AZO';if(path.includes('logo'))return'Logo da AZO';return img?.alt||`Imagem ${index+1}`;}
function imagesAt(docu,x,y){
 const out=[];
 for(const img of docu.images){
  // As três frentes ocupam a mesma área no celular. Só a aba ativa recebe o clique.
  if(img.closest('.frentes-deck .feature-item[inert]'))continue;
  const r=img.getBoundingClientRect();
  if(r.width<2||r.height<2||x<r.left||x>r.right||y<r.top||y>r.bottom)continue;
  const path=assetPath(img),id=path||img.currentSrc||img.src;
  if(!id||out.some(i=>i.id===id))continue;
  out.push({type:'image',element:img,path,id});
 }
 return out;
}

function highlight(el){const d=frameDoc();if(!d||!el)return;d.querySelectorAll('.ve3-selected').forEach(x=>x.classList.remove('ve3-selected'));el.classList.add('ve3-selected');}
function section(el){if(el?.closest('.site-header,.mobile-nav'))return'Menu principal';if(el?.closest('.hero,.inner-hero'))return'Topo da página';if(el?.closest('.services'))return'Seção Serviços';if(el?.closest('.projects,.projects-grid'))return'Seção Projetos';if(el?.closest('.method'))return'Seção Como trabalhamos';if(el?.closest('.about-teaser'))return'Seção Sobre a AZO';if(el?.closest('.footer'))return'Rodapé';if(el?.closest('form'))return'Formulário';return pageLabel();}
async function pageItems(){
 const id=pageId(), snap=await getDoc(doc(db,'sitePages',id));
 const expected=snap.data()??null;
 return {id,expected,items:expected?.items??[]};
}
async function saveItems({id,expected},items){
 const user=auth.currentUser;
 if(!user || id!==pageId())throw Error('Reabra a página antes de salvar.');
 await setDoc(doc(db,'sitePages',id),{page:id,items,updatedAt:serverTimestamp(),updatedBy:user.uid},{expected});
}

async function openText(node){
 const d=frameDoc(),side=$('#ve3-side');if(!d||!side||!node?.parentElement||projectManaged(node.parentElement))return;
 const element=node.parentElement,action=element.closest('a,button,[role="button"]'),key=textKey(node,d),hKey=action?.tagName==='A'?hrefKey(action,d):null,items=(await pageItems()).items,nodes=textsInBlock(node);
 selected={type:'text',node,element,action,key,hrefKey:hKey,href:action?.tagName==='A'?(action.getAttribute('href')||''):'',value:node.nodeValue.trim(),nodes};highlight(element);
 const has=items.some(i=>i.key===key)||(hKey&&items.some(i=>i.key===hKey));
 side.innerHTML=`<p class="eyebrow">${action?'Editar botão ou link':'Editar texto'}</p><h3>${esc(section(element))}</h3><span class="ve3-loc">${esc(pageLabel())}</span><div class="ve3-field"><label>Texto que aparece no site</label><textarea id="ve3-precision-text">${esc(selected.value)}</textarea></div>${hKey?`<div class="ve3-field"><label>Para onde este botão/link leva</label><input id="ve3-precision-href" value="${esc(selected.href)}"></div>`:''}<div class="ve3-actions"><button class="btn btn-primary" id="ve3-precision-save-text">Salvar alteração</button>${has?'<button class="btn btn-ghost" id="ve3-precision-restore-text">Voltar ao original</button>':''}</div>${nodes.length>1?`<div class="ve3-note"><b>Este bloco tem ${nodes.length} textos separados.</b> Escolha abaixo exatamente qual deseja editar.</div><div class="ve3-list">${nodes.map((n,i)=>`<button class="ve3-pick" type="button" data-precision-text="${i}"><span class="num">${i+1}</span><span><strong>${n===node?'Selecionado':'Outro texto'}</strong><small>${esc(n.nodeValue.trim().slice(0,100))}</small></span><b>→</b></button>`).join('')}</div>`:''}`;
 $('#ve3-precision-save-text').addEventListener('click',saveText);$('#ve3-precision-restore-text')?.addEventListener('click',restoreText);$$('[data-precision-text]',side).forEach(b=>b.addEventListener('click',()=>openText(nodes[Number(b.dataset.precisionText)])));
}
async function saveText(){if(selected?.type!=='text')return;const b=$('#ve3-precision-save-text'),value=$('#ve3-precision-text')?.value??'',href=selected.hrefKey?($('#ve3-precision-href')?.value.trim()||'#'):null;b.disabled=true;b.textContent='Salvando...';try{validateEditorLink(href);const previous=await pageItems(),cur=previous.items,keys=new Set([selected.key,selected.hrefKey].filter(Boolean)),next=cur.filter(i=>!keys.has(i.key));next.push({key:selected.key,type:'text',value});if(selected.hrefKey)next.push({key:selected.hrefKey,type:'attribute',attribute:'href',value:href});await saveItems(previous,next);const raw=selected.node.nodeValue||'',lead=raw.match(/^\s*/)?.[0]||'',trail=raw.match(/\s*$/)?.[0]||'';selected.node.nodeValue=`${lead}${value}${trail}`;if(selected.action?.tagName==='A'&&href)selected.action.setAttribute('href',href);toast('Texto alterado no site.');await openText(selected.node);}catch(e){toast(e.message||'Não foi possível salvar.','error');}finally{b.disabled=false;b.textContent='Salvar alteração';}}
async function restoreText(){if(selected?.type!=='text')return;try{const previous=await pageItems(),cur=previous.items,keys=new Set([selected.key,selected.hrefKey].filter(Boolean));await saveItems(previous,cur.filter(i=>!keys.has(i.key)));toast('Conteúdo original restaurado.');$('#ve3-reload')?.click();}catch(e){toast(e.message||'Não foi possível restaurar.','error');}}

const addHomeButton='<button type="button" class="btn btn-primary" data-add-home>+ Adicionar fotos à abertura</button>';
function showImages(items){const side=$('#ve3-side');if(!side)return;side.innerHTML=`<p class="eyebrow">Imagens deste mesmo lugar</p><h3>${items.length} imagens disponíveis.</h3><p>Estas imagens ficam sobrepostas e vão alternando no site. Escolha qual delas quer trocar.</p>${items.every(it=>isGalleryPhoto(it.path))?addHomeButton:""}<div class="ve3-list">${items.map((it,i)=>`<button class="ve3-pick" type="button" data-precision-image="${i}"><span class="thumb"><img src="${esc(it.element.currentSrc||it.element.src)}" alt=""></span><span><strong>${esc(imageName(it.path,it.element,i))}</strong><small>${esc(it.path||'Imagem de projeto')}</small></span><span class="num">${i+1}</span></button>`).join('')}</div>`;$$('[data-precision-image]',side).forEach(b=>b.addEventListener('click',()=>openImage(items[Number(b.dataset.precisionImage)],items)));}
function safe(v=''){return v.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-+|-+$/g,'')||'imagem';}
function upload(file,path,progress){return new Promise((resolve,reject)=>{const task=uploadBytesResumable(ref(storage,path),file,{contentType:file.type,cacheControl:'public,max-age=31536000,immutable'});task.on('state_changed',s=>progress?.(s.bytesTransferred/s.totalBytes),reject,async()=>resolve({url:await getDownloadURL(task.snapshot.ref),storagePath:task.snapshot.ref.fullPath,fileName:task.snapshot.fileName,contentType:task.snapshot.contentType,size:task.snapshot.size}));});}
async function openImage(item,group){const side=$('#ve3-side');if(!side)return;if(!item.path){side.innerHTML='<p class="eyebrow">Imagem</p><h3>Imagem de um projeto criado pelo painel</h3><p>Use a área Projetos no modo completo para trocar esta foto.</p><div class="ve3-actions"></div>';mountImagePositioning(item.element,side);mountTeamIdentification(item.element,side);return;}const snap=await getDoc(doc(db,'assets',assetDocId(item.path))).catch(()=>null);selected={...item,type:'image',group,override:snap?.exists()?snap.data():null};highlight(item.element);side.innerHTML=`<button class="ve3-back" id="ve3-precision-back-images" type="button">← Escolher outra imagem deste conjunto</button><p class="eyebrow">Trocar imagem</p><h3>${esc(imageName(item.path,item.element,Math.max(0,group.findIndex(i=>i.element===item.element))))}</h3><span class="ve3-loc">${esc(pageLabel())}</span><div class="ve3-preview"><img src="${esc(item.element.currentSrc||item.element.src)}"></div><div class="ve3-field"><label>Escolha a nova imagem</label><input id="ve3-precision-file" type="file" accept="image/*"></div><div class="ve3-actions"><button class="btn btn-primary" id="ve3-precision-save-image">Trocar imagem</button>${selected.override&&!isExtra(item.path)?'<button class="btn btn-ghost" id="ve3-precision-restore-image">Voltar ao original</button>':''}</div>`;if(group.length===1&&isGalleryPhoto(item.path))side.insertAdjacentHTML("beforeend",addHomeButton);mountImagePositioning(item.element,side);mountTeamIdentification(item.element,side);$('#ve3-precision-save-image').addEventListener('click',saveImage);$('#ve3-precision-restore-image')?.addEventListener('click',restoreImage);$('#ve3-precision-back-images').addEventListener('click',()=>group.length>1?showImages(group):$('#ve3-reload')?.click());}
async function saveImage(){if(selected?.type!=='image')return;const file=$('#ve3-precision-file')?.files?.[0];if(!file)return toast('Escolha uma imagem primeiro.','error');if(!file.type.startsWith('image/'))return toast('Escolha um arquivo de imagem.','error');if(file.size>30*1024*1024)return toast('A imagem deve ter no máximo 30 MB.','error');const user=auth.currentUser;if(!user)return toast('Sua sessão expirou. Entre novamente.','error');const b=$('#ve3-precision-save-image');b.disabled=true;try{const old=selected.override,up=await upload(file,`site/visual/${Date.now()}-${safe(file.name)}`,f=>b.textContent=`Enviando ${Math.round(f*100)}%`);await setDoc(doc(db,'assets',assetDocId(selected.path)),{path:selected.path,url:up.url,storagePath:up.storagePath,fileName:up.fileName,contentType:up.contentType,size:up.size,updatedAt:serverTimestamp(),updatedBy:user.uid});if(old?.storagePath&&old.storagePath!==up.storagePath)deleteObject(ref(storage,old.storagePath)).catch(()=>{});const d=frameDoc();d?.querySelectorAll('img').forEach(img=>{if(assetPath(img)===selected.path){img.dataset.cmsSource=selected.path;img.src=up.url;img.removeAttribute('srcset');}});selected.element.dataset.cmsSource=selected.path;selected.element.src=up.url;selected.override=up;toast('Imagem alterada no site.');await openImage(selected,selected.group||[selected]);}catch(e){toast(e.message||'Não foi possível trocar a imagem.','error');}finally{b.disabled=false;b.textContent='Trocar imagem';}}
async function restoreImage(){if(selected?.type!=='image'||!selected.override)return;try{await deleteDoc(doc(db,'assets',assetDocId(selected.path)));if(selected.override.storagePath)deleteObject(ref(storage,selected.override.storagePath)).catch(()=>{});toast('Imagem original restaurada.');$('#ve3-reload')?.click();}catch(e){toast(e.message||'Não foi possível restaurar.','error');}}

function badge(text,x,y){const b=$('#ve3-badge');if(!b)return;if(!text){b.style.display='none';return;}b.textContent=text;b.style.left=`${Math.max(8,Math.min(520,x+12))}px`;b.style.top=`${Math.max(48,y-34)}px`;b.style.display='block';}
function move(e){const d=frameDoc();if(!d?.body)return;const p=point(e),imgs=imagesAt(d,p.x,p.y);if(imgs.length){e.stopImmediatePropagation();badge(imgs.length>1?`✎ ${imgs.length} imagens aqui — clique para escolher`:`✎ Editar imagem`,p.x,p.y);return;}const n=textNodeAt(d,p.x,p.y);if(n?.parentElement&&!projectManaged(n.parentElement)){e.stopImmediatePropagation();const count=textsInBlock(n).length;badge(count>1?`✎ Editar este texto · ${count} textos neste bloco`:'✎ Editar texto',p.x,p.y);}}
function click(e){const d=frameDoc();if(!d?.body)return;const p=point(e),imgs=imagesAt(d,p.x,p.y);if(imgs.length){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();imgs.length>1?showImages(imgs):openImage(imgs[0],imgs);return;}const n=textNodeAt(d,p.x,p.y);if(n?.parentElement&&!projectManaged(n.parentElement)){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();openText(n);}}
function wire(){const g=$('#ve3-glass');if(!g||g===wiredGlass)return;wiredGlass=g;g.addEventListener('mousemove',move,true);g.addEventListener('click',click,true);}
const observer=new MutationObserver(wire);observer.observe(document.documentElement,{childList:true,subtree:true});document.addEventListener('DOMContentLoaded',wire);setInterval(wire,800);wire();
