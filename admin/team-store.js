import { auth,db,doc,getDoc,setDoc,serverTimestamp,supabase,supabaseConfig } from '../assets/js/firebase-config.js';
import { uploadMedia } from '../assets/js/image-upload.js';
import { requirePhotoAdmin } from '../assets/js/project-photo-store.js';
import { TEAM_ID,GROUP_PHOTO,PORTRAITS,ownsPortrait,readTeam,teamItems } from '../assets/js/team-members.mjs';

const bucket=supabaseConfig.bucket;
const types={'image/jpeg':'jpg','image/webp':'webp','image/png':'png','image/avif':'avif'};
export const publicURL=path=>supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;

export function validateImage(file) {
  if(!types[file.type])throw Error('Use uma foto em JPG, PNG, WebP ou AVIF.');
  if(!file.size || file.size>30*1024*1024)throw Error('Escolha uma foto de até 30 MB.');
  return types[file.type];
}
export async function getTeam() {
  const {data,error}=await supabase.from('site_pages').select('items').eq('id',TEAM_ID).maybeSingle();
  if(error)throw error;
  return readTeam(data?.items);
}
export async function getGroupPhoto(){
  const {data,error}=await supabase.from('assets').select('url').eq('path',GROUP_PHOTO).maybeSingle();
  if(error)throw error;
  return data?.url || '../'+GROUP_PHOTO;
}
async function removePortrait({key,path}) {
  if(!ownsPortrait(key,path))return;
  const {error}=await supabase.storage.from(bucket).remove([path]);
  if(error)throw error;
}

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export async function saveTeam(original,proposed,upload) {
  const uid=await requirePhotoAdmin(auth.currentUser);
  const check=async()=>{
    const snap=await getDoc(doc(db,'sitePages',TEAM_ID));
    if(!same(readTeam(snap.data()?.items),original))throw Error('A equipe foi alterada em outra sessão. Atualize a lista antes de salvar.');
    return snap.data()??null;
  };
  const expected=await check();
  const next=proposed.map(person=>({...person}));
  let added;
  let writing=false;
  try{
    if(upload){
      const person=next.find(item=>item.key===upload.key);
      const target=PORTRAITS+person.key+'/'+crypto.randomUUID()+'.'+validateImage(upload.file);
      if(!ownsPortrait(person.key,target))throw Error('Integrante inválido.');
      const result=await uploadMedia(supabase,bucket,target,upload.file,{upsert:false,cacheControl:'31536000'});
      person.path=result.path;
      added=person;
      await check();
    }
    const items=teamItems(next);
    writing=true;
    await setDoc(doc(db,'sitePages',TEAM_ID),{page:TEAM_ID,items,updatedBy:uid,updatedAt:serverTimestamp()},{expected});
    const stored=await getTeam();
    if(!same(stored,readTeam(items)))throw Error('Confira se a alteração foi salva antes de tentar outra vez.');
    // Só a foto individual substituída ou removida pode ser excluída, após a confirmação.
    for(const person of original){
      if(person.path && !stored.some(p=>p.path===person.path))await removePortrait(person).catch(console.warn);
    }
    return stored;
  }catch(error){
    if(!writing && added)await removePortrait(added).catch(console.warn);
    throw error;
  }
}
