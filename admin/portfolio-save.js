import { auth, db, doc, getDoc, setDoc, deleteDoc, serverTimestamp, supabase, supabaseConfig } from '../assets/js/firebase-config.js';
import { requirePhotoAdmin } from '../assets/js/project-photo-store.js';
import { uploadMedia } from '../assets/js/image-upload.js';
import { BACKGROUND, readMedia, mediaFolder, mediaItems, ownedPath, videoId } from '../assets/js/portfolio-media.mjs';
import { loadMedia } from '../assets/js/portfolio-media-store.js';

const photos = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'};
const videos = {'video/mp4':'mp4','video/webm':'webm'};
export const accept = id => Object.keys(id===BACKGROUND ? photos : videos).join(',');

export function validateFile(id,file) {
  const extension = (id===BACKGROUND ? photos : videos)[file.type];
  if (!extension) throw Error(id===BACKGROUND ? 'Use uma imagem JPG, PNG, WebP ou AVIF.' : 'Use um vídeo MP4 ou WebM.');
  if (!file.size || file.size>80*1024*1024) throw Error('Selecione um arquivo válido de até 80 MB.');
  return extension;
}

async function removeFiles(id,paths) {
  const files = [...new Set(paths.filter(path=>ownedPath(id,path)))];
  if (!files.length) return;
  const {error} = await supabase.storage.from(supabaseConfig.bucket).remove(files);
  if (error) throw error;
}

const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);

export async function saveMedia(id,original,draft,progress) {
  const uid = await requirePhotoAdmin(auth.currentUser);
  const uploaded = [], next = [];
  const check = async () => {
    const snap=await getDoc(doc(db,'sitePages',id));
    if (!same(readMedia(id,snap.data()?.items),original)) throw Error('O conteúdo mudou em outra sessão. Feche e abra novamente para ver a versão atual.');
    return snap.data()??null;
  };
  const expected=await check();
  let writing = false;
  try {
    let count = 0;
    const total = draft.filter(s=>s.file).length;
    for (const slide of draft) {
      if (slide.file) {
        progress('Enviando arquivo '+(++count)+' de '+total+'…');
        const extension = validateFile(id,slide.file);
        const target = mediaFolder(id)+crypto.randomUUID()+'.'+extension;
        const {path} = await uploadMedia(supabase,supabaseConfig.bucket,target,slide.file,{upsert:false,cacheControl:'31536000'});
        uploaded.push(path);
        next.push({path});
      } else {
        next.push(slide.path ? {path:slide.path} : {slot:slide.slot});
      }
    }
    const items = mediaItems(id,next);
    progress('Salvando alterações…');
    if (uploaded.length) await check();
    writing = true;
    await setDoc(doc(db,'sitePages',id),{page:id,items,updatedBy:uid,updatedAt:serverTimestamp()},{expected});
    if (!same(await loadMedia(id),next)) throw Error('Não foi possível confirmar a alteração. Reabra para conferir.');
  } catch(error) {
    // Se a conexão cair durante a gravação, o novo arquivo já pode estar publicado.
    if (!writing) await removeFiles(id,uploaded).catch(console.warn);
    throw error;
  }
  const old = original.map(s=>s.path).filter(path=>!next.some(n=>n.path===path));
  await removeFiles(id,old).catch(console.warn);
}

export async function removeProjectVideo(projectKey) {
  const id = videoId(projectKey);
  const saved = await loadMedia(id);
  if (!saved.length) return;
  await requirePhotoAdmin(auth.currentUser);
  await deleteDoc(doc(db,'sitePages',id));
  await removeFiles(id,saved.map(s=>s.path));
}
