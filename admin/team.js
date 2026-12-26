import { GROUP_PHOTO,portraitURL } from '../assets/js/team-members.mjs';
import { getGroupPhoto,getTeam,publicURL,saveTeam,validateImage } from './team-store.js';

const $=selector=>document.querySelector(selector);
const el=(tag,cls,text='')=>{
  const element=document.createElement(tag);
  element.className=cls;
  element.textContent=text;
  return element;
};
const src=member=>portraitURL(member,publicURL);
const position=member=>member.x+'% '+member.y+'%';

export function initTeam({replaceAsset,toast}) {
  const list=$('#team-list'), add=$('#team-add'), group=$('#team-group-img');
  const dialog=$('#team-dialog'), form=$('#team-form');
  const fileInput=$('#team-file'), pick=$('#team-choose'), preview=$('#team-preview');
  const name=$('#team-name'), role=$('#team-role'), bio=$('#team-bio'), crop=$('#team-offset');
  const save=$('#team-save'),cancel=$('#team-cancel'),feedback=$('#team-feedback');
  let roster=[], version=0, locked=false, editing, mode, file, temp, axis;
  const updateCounter=()=>$('#team-length').textContent=bio.value.length+' / '+bio.maxLength;
  const frameOpen=()=>$('#view-visual-v3.active') && $('#ve3-frame');
  function refreshPreview(){
    if(frameOpen() && ['sobre','index'].includes($('#ve3-page').value))$('#ve3-reload').click();
  }
  function action(text,title,fn,cls='btn btn-ghost') {
    const button=el('button',cls,text);
    button.type='button';
    button.title=title;
    button.setAttribute('aria-label',title);
    button.onclick=fn;
    return button;
  }
  function row(member,i) {
    const item=el('article','team-row');
    item.dataset.key=member.key;
    const img=new Image();
    img.src=src(member);
    img.style.objectPosition=position(member);
    img.alt='';
    const info=el('div','team-info');
    info.append(el('h4','',member.name),el('p','',member.role));
    const order=el('div','team-order');
    for(const step of [-1,1]){
      const move=action(step<0?'↑':'↓',(step<0?'Subir ':'Descer ')+member.name,()=>{
        const next=roster.slice();
        next.splice(i+step,0,...next.splice(i,1));
        change(next,'Ordem atualizada.');
      });
      move.disabled=!roster[i+step];
      order.append(move);
    }
    const actions=el('div','team-actions');
    actions.append(action('Editar','Editar '+member.name,()=>open('edit',member)),
      action('Remover','Remover '+member.name,()=>open('remove',member),'btn btn-danger'));
    item.append(img,info,order,actions);
    return item;
  }
  function render() {
    list.replaceChildren(...roster.map(row));
    $('#team-status').textContent=roster.length?'':'O carrossel está oculto. Adicione o primeiro integrante para exibi-lo.';
    add.disabled=$('#team-group-edit').disabled=false;
  }
  async function load() {
    const request=++version;
    add.disabled=$('#team-group-edit').disabled=true;
    list.replaceChildren();
    $('#team-status').textContent='Carregando a equipe…';
    $('#team-reload').hidden=true;
    try{
      const [members,url]=await Promise.all([getTeam(),getGroupPhoto()]);
      if(request!==version)return false;
      roster=members;
      group.src=url;
      group.hidden=false;
      render();
      return true;
    }catch{
      $('#team-status').textContent='Não foi possível abrir a equipe.';
      $('#team-reload').hidden=false;
      return false;
    }
  }
  async function change(next,message,upload){
    const request=++version;
    list.inert=true;
    add.disabled=true;
    try{
      const stored=await saveTeam(roster,next,upload);
      if(request===version){
        roster=stored;
        render();
      }else await load();
      toast(message);
      refreshPreview();
      return true;
    }catch(error){
      if(dialog.open)feedback.textContent=error.message;
      else toast(error.message,'error');
      $('#team-reload').hidden=false;
      return false;
    }finally{
      list.inert=false;
      add.disabled=false;
    }
  }

  function busy(value){
    locked=value;
    $('.team-form-body').inert=value;
    cancel.disabled=save.disabled=value;
  }
  function clearFile(){
    if(temp)URL.revokeObjectURL(temp);
    file=temp=null;
    fileInput.value='';
  }
  function open(type,member){
    if(dialog.open)return;
    mode=type;
    const groupMode=type==='group', removing=type==='remove';
    form.reset();
    clearFile();
    feedback.textContent='';
    editing=member ? {...member} : {key:crypto.randomUUID(),path:'',x:50,y:25};
    name.value=editing.name||'';
    role.value=editing.role||'';
    bio.value=editing.bio||'';
    updateCounter();
    const readOnly=groupMode||removing;
    dialog.dataset.mode=type;
    $('.team-details').hidden=readOnly;
    name.disabled=role.disabled=bio.disabled=readOnly;
    $('#team-title').textContent=({add:'Adicionar integrante',edit:'Editar integrante',remove:'Remover '+member?.name+'?',group:'Trocar foto da equipe'})[type];
    $('#team-note').textContent=groupMode?'A nova foto aparecerá na Home e na página Sobre. Depois da troca, identifique as pessoas na nova imagem pelo editor visual.':
      removing?'O perfil e o retrato sairão do carrossel. A foto coletiva será mantida.'+(roster.length===1?' Como é o último perfil, o carrossel ficará oculto.':''):'';
    $('#team-note').hidden=!readOnly;
    pick.hidden=$('.team-editor-photo small').hidden=removing;
    pick.textContent=member || groupMode?'Trocar foto':'Escolher foto';
    $('#team-crop').hidden=true;
    preview.hidden=!member&&!groupMode;
    preview.removeAttribute('src');
    preview.style.objectPosition=position(editing);
    if(member)preview.src=src(member);
    if(groupMode){preview.src=group.src;preview.style.objectPosition='center'}
    save.className=removing?'btn btn-danger':'btn btn-primary';
    save.textContent=({add:'Adicionar integrante',edit:'Salvar alterações',remove:'Remover integrante',group:'Salvar foto'})[type];
    busy(false);
    save.disabled=groupMode;
    dialog.showModal();
    if(!readOnly)name.focus();
    if(removing)cancel.focus();
  }

  preview.onload=()=>{
    if(mode==='remove'||mode==='group')return;
    axis=preview.naturalWidth>preview.naturalHeight?'x':'y';
    crop.value=editing[axis];
    $('#team-crop').hidden=preview.naturalWidth===preview.naturalHeight;
  };
  crop.oninput=()=>{
    editing[axis]=Number(crop.value);
    preview.style.objectPosition=position(editing);
  };
  bio.oninput=updateCounter;
  pick.onclick=()=>{fileInput.value='';fileInput.click()};
  fileInput.onchange=async()=>{
    const next=fileInput.files[0];
    if(!next||locked)return;
    busy(true);
    let url;
    try{
      validateImage(next);
      url=URL.createObjectURL(next);
      const check=new Image();
      check.src=url;
      await check.decode().catch(()=>{throw Error('Não foi possível abrir a foto. Escolha outro arquivo.')});
      clearFile();
      file=next;
      temp=url;
      editing.x=50;
      editing.y=mode==='group'?50:25;
      preview.hidden=false;
      preview.style.objectPosition=position(editing);
      preview.src=url;
      feedback.textContent='';
      pick.textContent='Trocar foto';
    }catch(error){
      if(url)URL.revokeObjectURL(url);
      feedback.textContent=error.message;
    }finally{
      busy(false);
      save.disabled=mode==='group'&&!file;
    }
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(locked)return;
    feedback.textContent='';
    if((mode==='add'||mode==='group')&&!file){
      feedback.textContent='Escolha uma foto antes de salvar.';
      return;
    }
    busy(true);
    let success=false;
    try{
      feedback.textContent=file?'Enviando foto…':'Salvando…';
      if(mode==='group'){
        group.src=await replaceAsset(GROUP_PHOTO,file);
        toast('Foto da equipe atualizada.');
        refreshPreview();
        success=true;
      }else{
        let next=roster.slice();
        if(mode==='remove')next=next.filter(p=>p.key!==editing.key);
        else{
          Object.assign(editing,{name:name.value.trim(),role:role.value.trim(),bio:bio.value.trim()});
          if(!editing.name||!editing.role)throw Error('Informe o nome e o cargo.');
          if(mode==='add')next.push(editing);
          else next=next.map(p=>p.key===editing.key?editing:p);
        }
        success=await change(next,mode==='remove'?'Integrante removido.':'Perfil salvo.',file&&{file,key:editing.key});
      }
      if(success)dialog.close();
    }catch(error){
      feedback.textContent=error.message||'Não foi possível salvar.';
    }finally{
      busy(false);
    }
  };
  cancel.onclick=()=>dialog.close();
  dialog.oncancel=event=>{if(locked)event.preventDefault()};
  dialog.onclose=clearFile;
  add.onclick=()=>open('add');
  $('#team-group-edit').onclick=()=>open('group');
  $('#team-reload').onclick=load;
  document.addEventListener('azo:edit-member',async event=>{
    if(await load()){
      const person=roster.find(p=>p.key===event.detail);
      if(person)open('edit',person);
      else $('[data-view="team"]').click();
    }else toast('Atualize a página para editar a equipe.','error');
  });
  return {load};
}
