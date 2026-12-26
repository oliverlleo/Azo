import { supabase } from './firebase-config.js';
import { BUILTIN_PROJECTS, coverId, portfolioDetails, chooseCover, sortPortfolioProjects } from './project-cover.mjs';
import { readProjectPresentation } from './project-cover-store.js';
import { readPortfolioOrders } from './project-order-store.js';
import { visibleProjectPhotos } from './project-photo-visibility.mjs';
import { readProjectPhotoVisibility } from './project-photo-store.js';
import { defaultSlides } from './portfolio-media.mjs';

async function rows(query) {
  const {data, error} = await query;
  if (error) throw error;
  return data || [];
}

// Os projetos originais têm substituições, fotos extras e visibilidade próprias no Studio.
export async function catalog() {
  const [custom, original, media, page, visibility, settings, orders] = await Promise.all([
    rows(supabase.from('projects').select('id,title,category,description,images,cover_url,sort_order').eq('published', true)),
    rows(supabase.from('project_settings').select('builtin_key,title,category,description,sort_order,published')),
    rows(supabase.from('assets').select('path,url')),
    rows(supabase.from('site_pages').select('items').eq('id','projetos')),
    readProjectPhotoVisibility(), readProjectPresentation(), readPortfolioOrders()
  ]);
  const assets = new Map(media.map(m=>[m.path,m.url]));
  const root = new URL('../../', import.meta.url);
  const resolve = path => assets.get(path) || new URL(path,root).href;
  const items = page[0]?.items || [];
  function project(kind,key,row,photos) {
    if (!photos.length || !row.title) return null;
    const id = coverId(kind,key);
    const setting = settings.get(id);
    const cover = chooseCover(setting?.cover,photos,row.cover_url).url;
    const details = portfolioDetails(setting,row.sort_order ?? row.order);
    return {
      id, key:kind+'-'+key, title:row.title.trim(), category:row.category || '',
      description:(row.description || '').trim(), photos, cover, ...details
    };
  }
  const builtins = BUILTIN_PROJECTS.map(defaults=>{
    const row = original.find(o=>o.builtin_key.toUpperCase()===defaults.key);
    if (row?.published===false) return null;
    const photos = visibleProjectPhotos(defaults.key,visibility.hidden,visibility.additions)
      .map(key=>({key,url:visibility.additions.get(key)?.url || resolve(key)}));
    return project('builtin',defaults.key,{...defaults,...row},photos);
  });
  const added = custom.map(row=>{
    const photos = (row.images || []).filter(photo=>photo?.url)
      .map(photo=>({key:photo.url,url:photo.url,alt:photo.alt}));
    return project('custom',row.id,row,photos);
  });
  const projects = [...builtins,...added].filter(Boolean);
  const groups = Object.fromEntries(['exteriores','interiores'].map(section=>[
    section,sortPortfolioProjects(projects.filter(p=>p.section===section),orders.get(section))
  ]));
  const defaults = defaultSlides(resolve('assets/images/project-feature.webp'),groups);
  return {groups,items,resolve,defaults};
}
