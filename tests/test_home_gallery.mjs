import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {test} from 'node:test';
import {galleryState,editGallery,isGalleryPhoto,isExtra} from '../assets/js/home-gallery.mjs';

const base = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name,base),'utf8');
const html = read('index.html');
const manifest = JSON.parse(read('assets/data/image-manifest.json'));
const photos = manifest.assets.filter(isGalleryPhoto);

test('as fotos da abertura estão no manifesto e têm arquivos próprios',()=>{
  assert.equal(manifest.assets.length,manifest.count);
  assert.equal(photos.length,11);
  assert.equal(new Set(photos).size,11);
  const frames = [...html.matchAll(/data-cms-source="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(frames, photos);
  assert.ok(photos.every(path=>existsSync(new URL(path,base))));
  assert.doesNotMatch(html,/assets\/preview|noindex/);
});

test('uma imagem nova é anexada sem duplicar substituições e sem incluir projetos',()=>{
  const extra='assets/images/home/hero-extra-123-abcdef.webp';
  assert.ok(isExtra(extra));
  const assets=new Map([[extra,{url:'foto'}],[photos[0],{url:'troca'}],['assets/images/projects/as-1.webp',{url:'projeto'}]]);
  const initial=galleryState(photos,assets);
  assert.deepEqual(initial.visible,[...photos,extra]);
  const saved=editGallery([],initial,extra,'prev');
  assert.equal(galleryState(photos,assets,saved).visible.at(-2),extra);
  assert.deepEqual(galleryState(photos,new Map(),saved).visible,photos);
});

test('ordenar, ocultar e reexibir preserva textos, links e enquadramentos',()=>{
  const content=['text','image-position','attribute'].map(type=>({key:type,type,value:'valor'}));
  const [a,b]=photos;
  const state=items=>galleryState([a,b],new Map(),items);
  let items=editGallery(content,state(content),a,'next');
  assert.deepEqual(state(items).visible,[b,a]);
  items=editGallery(items,state(items),a,'hide');
  assert.deepEqual(state(items).visible,[b]);
  assert.throws(()=>editGallery(items,state(items),b,'hide'),/pelo menos uma/);
  items=editGallery(items,state(items),a,'show');
  assert.deepEqual(state(items).visible,[b,a]);
  assert.deepEqual(items.slice(0,-1),content);
  assert.equal(items.length,content.length+1);
});
