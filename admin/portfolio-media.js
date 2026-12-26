import { BACKGROUND, slidesFor, videoId } from '../assets/js/portfolio-media.mjs';
import { loadMedia, publicUrl } from '../assets/js/portfolio-media-store.js';
import { catalog } from '../assets/js/portfolio-catalog.js';
import { accept, saveMedia, validateFile } from './portfolio-save.js';

const $ = (selector,root=document) => root.querySelector(selector);

function notify(message) {
  const toast = document.createElement('div');
  toast.className = 'toast success';
  toast.textContent = message;
  $('#toast-stack').append(toast);
  setTimeout(()=>toast.remove(),3500);
}

function openMedia(id,title) {
  const background = id===BACKGROUND;
  const dialog = document.createElement('dialog');
  dialog.className = 'portfolio-media';
  dialog.setAttribute('aria-labelledby','pm-title');
  dialog.setAttribute('aria-describedby','pm-hint');
  dialog.innerHTML = [
    '<header><p class="eyebrow"></p><h2 id="pm-title"></h2><p id="pm-hint"></p></header>',
    '<div class="pm-content"><div class="pm-list"></div>',
    '<div class="pm-tools"><button class="btn btn-ghost pm-add"></button>',
    '<button class="pm-reset"></button></div></div>',
    '<div class="pm-feedback" role="status" aria-live="polite"></div>',
    '<footer><button class="btn btn-ghost pm-cancel">Cancelar</button>',
    '<button class="btn btn-primary pm-save" disabled>Salvar alterações</button></footer>',
    '<input type="file" hidden>'
  ].join('');
  const find = selector=>$(selector,dialog);
  const list = find('.pm-list'), content = find('.pm-content'), feedback = find('.pm-feedback');
  const input = find('input'), add = find('.pm-add'), reset = find('.pm-reset');
  const cancel = find('.pm-cancel'), save = find('.pm-save');
  input.accept = accept(id);
  find('.eyebrow').textContent = background ? 'Projetos' : 'Vídeo do projeto';
  find('#pm-title').textContent = title;
  find('#pm-hint').textContent = background
    ? 'Estas fotos aparecem no topo do portfólio. A página inicial continua igual. Prefira fotos horizontais em JPG, PNG, WebP ou AVIF.'
    : 'O vídeo substitui a apresentação de fotos só neste projeto. Prefira o formato vertical 9:16 em MP4 ou WebM, até 80 MB.';
  reset.textContent = background ? 'Restaurar fotos padrão' : 'Voltar às fotos automáticas';
  let original, defaults, draft = [], index, dirty = false, busy = false;
  const urls = new Set();
  function status(text='',error=false) {
    feedback.textContent = text;
    feedback.classList.toggle('is-error',error);
  }
  function lock(value) {
    busy = value;
    content.inert = value;
    cancel.disabled = save.disabled = value;
    save.disabled = value || !dirty;
  }
  function choose(at) {
    index = at;
    input.multiple = background && at===undefined;
    input.value = '';
    input.click();
  }
  function action(label,name,fn,disabled=false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-label',name);
    button.title = name;
    button.disabled = disabled;
    button.onclick = fn;
    return button;
  }
  function draw(changed=true) {
    dirty = changed;
    save.disabled = !dirty;
    status();
    list.replaceChildren();
    for (const url of urls) if (!draft.some(s=>s.url===url)) {
      URL.revokeObjectURL(url);
      urls.delete(url);
    }
    reset.hidden = background ? !changed && !original.length : !draft.length;
    if (!background) {
      add.textContent = draft.length ? 'Trocar vídeo' : 'Adicionar vídeo';
      if (draft.length) {
        const video = document.createElement('video');
        video.controls = video.playsInline = video.muted = true;
        video.preload = 'metadata';
        video.src = draft[0].url;
        video.onerror = ()=>{
          if (!video.isConnected) return;
          status('Não foi possível reproduzir o vídeo. Tente um MP4 com codificação H.264.',true);
          save.disabled = true;
        };
        list.append(video);
      } else {
        const empty = document.createElement('p');
        empty.className = 'pm-empty';
        empty.textContent = 'Apresentação automática com as fotos do projeto';
        list.append(empty);
      }
      return;
    }
    add.textContent = '+ Adicionar fotos';
    draft.forEach((slide,i)=>{
      const row = document.createElement('div');
      row.className = 'pm-slide';
      const thumbnail = new Image();
      thumbnail.src = slide.url;
      thumbnail.alt = '';
      const label = document.createElement('b');
      const name = 'Foto '+String(i+1).padStart(2,'0');
      label.textContent = name;
      const move = delta=>{
        const to = i+delta;
        draft.splice(to,0,...draft.splice(i,1));
        draw();
        list.children[to].scrollIntoView({block:'nearest'});
        list.children[to].querySelector('button:enabled').focus({preventScroll:true});
      };
      row.append(thumbnail,label,
        action('↑','Subir '+name,()=>move(-1),i===0),
        action('↓','Descer '+name,()=>move(1),i===draft.length-1),
        action('Trocar','Trocar '+name,()=>choose(i)),
        action('Remover','Remover '+name,()=>{draft.splice(i,1);draw()},draft.length===1));
      list.append(row);
    });
  }
  input.onchange = async ()=>{
    if (!input.files.length || busy) return;
    lock(true);
    const files = [...input.files];
    const added = [];
    try {
      status('Verificando arquivos…');
      for (const file of files) {
        validateFile(id,file);
        const url = URL.createObjectURL(file);
        urls.add(url);
        added.push({file,url});
        if (background) {
          const image = new Image();
          image.src = url;
          await image.decode().catch(()=>{throw Error('Não foi possível abrir uma das fotos. Selecione uma imagem válida.')});
        } else {
          const probe = document.createElement('video');
          probe.preload = 'metadata';
          await new Promise((resolve,reject)=>{
            probe.onloadedmetadata = ()=>probe.videoWidth ? resolve() : probe.onerror();
            probe.onerror = ()=>reject(Error('O vídeo não abriu. Tente um MP4 com codificação H.264.'));
            probe.src = url;
          });
        }
      }
      if (!background) draft = added;
      else if (index===undefined) draft.push(...added);
      else draft[index] = added[0];
      draw();
      if (background && index===undefined) list.lastElementChild?.scrollIntoView({block:'nearest'});
    } catch(error) {
      for (const {url} of added) { URL.revokeObjectURL(url); urls.delete(url); }
      status(error.message,true);
    } finally {
      lock(false);
    }
  };
  add.onclick = ()=>choose();
  reset.onclick = ()=>{
    draft = background ? slidesFor([],defaults,publicUrl) : [];
    draw(!!original.length);
  };
  cancel.onclick = ()=>dialog.close();
  dialog.oncancel = e=>{if (busy) e.preventDefault()};
  dialog.onclose = ()=>{
    find('video')?.pause();
    for (const url of urls) URL.revokeObjectURL(url);
    dialog.remove();
  };
  save.onclick = async ()=>{
    if (busy || !dirty) return;
    lock(true);
    status('Salvando…');
    try {
      const standard = background && draft.map(s=>s.slot).join(',')===slidesFor([],defaults,publicUrl).map(s=>s.slot).join(',');
      await saveMedia(id,original,standard ? [] : draft,status);
      dialog.close();
      notify(background ? 'Fundo do portfólio atualizado.' : 'Apresentação do projeto atualizada.');
      if (background && $('#ve3-page')?.value==='projetos' && $('#ve3-frame')?.getClientRects().length) $('#ve3-reload')?.click();
    } catch(error) {
      lock(false);
      status(error.message || 'Não foi possível salvar. Tente novamente.',true);
    }
  };
  document.body.append(dialog);
  content.hidden = true;
  dialog.showModal();
  status('Carregando…');
  Promise.all([loadMedia(id),background ? catalog() : null]).then(([saved,portfolio])=>{
    if (!dialog.open) return;
    original = saved;
    defaults = portfolio?.defaults;
    draft = background ? slidesFor(saved,defaults,publicUrl) : saved.map(s=>({...s,url:publicUrl(s.path)}));
    content.hidden = false;
    draw(false);
  }).catch(()=>status('Não foi possível abrir as mídias. Feche e tente novamente.',true));
}

$('#view-projects').addEventListener('click',event=>{
  const button = event.target.closest('#portfolio-slides,[data-portfolio-video]');
  if (!button || $('.portfolio-media[open]')) return;
  if (button.id==='portfolio-slides') openMedia(BACKGROUND,'Fundo do portfólio');
  else openMedia(videoId(button.dataset.portfolioVideo),$('h3',button.closest('.project-row')).textContent);
});
