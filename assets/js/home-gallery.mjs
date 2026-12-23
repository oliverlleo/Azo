// O caminho identifica a foto mesmo depois de uma substituição ou mudança de ordem.
// As imagens adicionais usam a mesma coleção "assets" do editor visual.
export const GALLERY_KEY = 'home-gallery';
export const isExtra = path => /^assets\/images\/home\/hero-extra-\d+-[\da-f-]+\.webp$/.test(path);
export const isGalleryPhoto = path => /^assets\/images\/home\/hero-\d+\.jpg$/.test(path) || isExtra(path);

export function galleryState(defaults, assets, items = []) {
  const extras = [...assets.keys()].filter(path => isExtra(path) && assets.get(path)?.url).sort();
  const available = new Set([...defaults.filter(isGalleryPhoto), ...extras]);
  const value = items.find(item => item.key === GALLERY_KEY)?.value;
  const ordered = Array.isArray(value?.order) ? value.order.filter(path => available.has(path)) : [];
  const order = [...new Set([...ordered, ...available])];
  const hidden = new Set(Array.isArray(value?.hidden) ? value.hidden.filter(path => available.has(path)) : []);
  if (order.length && hidden.size === order.length) hidden.delete(order[0]);
  return {order, hidden, visible:order.filter(path => !hidden.has(path))};
}

export function editGallery(items, gallery, path, action) {
  const {order, hidden, visible} = gallery;
  if (!order.includes(path)) throw Error('Foto indisponível. Atualize a lista.');
  const next = [...order], excluded = new Set(hidden);
  if (action === 'show') excluded.delete(path);
  else if (action === 'hide') {
    if (visible.length <= 1) throw Error('Mantenha pelo menos uma foto na abertura.');
    excluded.add(path);
  } else if (action === 'prev' || action === 'next') {
    const i = next.indexOf(path), j = i + (action === 'prev' ? -1 : 1);
    if (j < 0 || j >= next.length) throw Error('Não é possível mover a foto nessa direção.');
    [next[i],next[j]] = [next[j],next[i]];
  } else throw Error('Ação inválida.');
  return [...items.filter(item => item.key !== GALLERY_KEY), {
    key:GALLERY_KEY, type:GALLERY_KEY, value:{order:next,hidden:[...excluded]}
  }];
}
