export const BACKGROUND = 'azo-portfolio-slides';
const videoPrefix = 'azo-portfolio-video-';
const projectKey = /^(builtin|custom)-[a-zA-Z0-9_-]{1,100}$/;

export function videoId(project) {
  if (!projectKey.test(project)) throw Error('Projeto inválido.');
  return videoPrefix + project;
}

// A galeria da Home, os arquivos das capas e os vídeos de outras casas nunca
// são destinos válidos para gravar ou excluir uma mídia deste registro.
export function mediaFolder(id) {
  if (id === BACKGROUND) return 'site/assets/portfolio/slides/';
  const key = id.slice(videoPrefix.length);
  if (videoId(key) !== id) throw Error('Mídia inválida.');
  return 'site/assets/portfolio/videos/' + key + '/';
}

export function ownedPath(id, path) {
  const folder = mediaFolder(id);
  if (typeof path !== 'string' || !path.startsWith(folder)) return false;
  const file = path.slice(folder.length);
  return id === BACKGROUND ? /^[\da-f-]{36,73}\.(jpe?g|png|webp|avif)$/i.test(file)
                          : /^[\da-f-]{36}\.(mp4|webm)$/i.test(file);
}

export function readMedia(id, items) {
  const type = id === BACKGROUND ? 'portfolio-images' : 'portfolio-video';
  const value = Array.isArray(items) && items.find(i=>i?.type===type && i.key==='media')?.value;
  if (!Array.isArray(value)) return [];
  if (id !== BACKGROUND) return ownedPath(id,value[0]?.path) ? [{path:value[0].path}] : [];
  return value.flatMap(item=>{
    if (ownedPath(id,item?.path)) return [{path:item.path}];
    return Number.isInteger(item?.slot) && item.slot>=0 && item.slot<5 ? [{slot:item.slot}] : [];
  });
}

export function mediaItems(id, entries) {
  const type = id === BACKGROUND ? 'portfolio-images' : 'portfolio-video';
  const items = [{key:'media',type,value:entries}];
  if (JSON.stringify(readMedia(id,items))!==JSON.stringify(entries)) throw Error('Mídia inválida.');
  return items;
}

export function defaultSlides(hero, groups) {
  const covers = [groups.exteriores[1],groups.interiores[0],groups.exteriores[3],groups.interiores[2]];
  return [hero,...covers.map(p=>p?.cover)];
}

export function slidesFor(entries, defaults, publicUrl) {
  const fallback = () => defaults.map((url,slot)=>({slot,url})).filter(s=>s.url);
  const slides = entries.map(s=>({...s,url:s.path?publicUrl(s.path):defaults[s.slot]})).filter(s=>s.url);
  return slides.length ? slides : fallback();
}
