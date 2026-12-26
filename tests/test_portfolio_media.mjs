import test from 'node:test';
import assert from 'node:assert/strict';
import { BACKGROUND, videoId, mediaFolder, ownedPath, mediaItems, readMedia, defaultSlides, slidesFor } from '../assets/js/portfolio-media.mjs';

const uuid = '6c7fce32-67ab-4f22-bc60-8c3d91744945';
const path = mediaFolder(BACKGROUND)+uuid+'-'+uuid+'.webp';
const video = videoId('builtin-AS');
const custom = videoId('custom-'+uuid);
const url = source => '/bucket/'+source;

test('O fundo padrão usa a abertura e as capas da prévia, sem depender da Home',()=>{
  const groups = {
    exteriores: ['a','b','c','d'].map(cover=>({cover})),
    interiores: ['e','f','g'].map(cover=>({cover}))
  };
  const defaults = defaultSlides('hero',groups);
  assert.deepEqual(defaults,['hero','b','e','d','g']);
  const draft = [{slot:1},{path},{slot:0}];
  const saved = readMedia(BACKGROUND,mediaItems(BACKGROUND,draft));
  assert.deepEqual(saved,draft);
  assert.deepEqual(slidesFor(saved,defaults,url).map(s=>s.url),['b',url(path),'hero']);
  assert.deepEqual(slidesFor([],defaults,url).map(s=>s.url),defaults);
});

test('Faltando capas, mantém fotos disponíveis e preserva os índices das demais',()=>{
  const defaults = defaultSlides('hero',{exteriores:[],interiores:[{cover:'i'}]});
  assert.deepEqual(slidesFor([{slot:4}],defaults,url),[{slot:0,url:'hero'},{slot:2,url:'i'}]);
  assert.deepEqual(slidesFor([{slot:3},{path}],defaults,url),[{path,url:url(path)}]);
});

test('Cada vídeo pertence a um único projeto. Remover restaura a apresentação',()=>{
  for (const id of [custom,video]) {
    const entry = {path:mediaFolder(id)+uuid+'.mp4'};
    const record = mediaItems(id,[entry]);
    assert.deepEqual(readMedia(id,record),[entry]);
    assert.deepEqual(readMedia(id===video ? custom : video,record),[]);
    assert.deepEqual(readMedia(id,mediaItems(id,[])),[]);
    assert.throws(()=>mediaItems(id,[entry,entry]));
    assert.ok(ownedPath(id,mediaFolder(id)+uuid+'.webm'));
  }
});

test('Impede gravar ou excluir arquivos da Home, de outra seção ou de outro projeto',()=>{
  assert.throws(()=>videoId('builtin-../../home'));
  assert.throws(()=>mediaFolder('index'));
  for (const bad of ['site/assets/home/hero-01.jpg',mediaFolder(video)+'../'+uuid+'.mp4',mediaFolder(custom)+uuid+'.mp4',path]) {
    assert.equal(ownedPath(video,bad),false);
    assert.throws(()=>mediaItems(video,[{path:bad}]));
  }
  assert.equal(ownedPath(BACKGROUND,mediaFolder(video)+uuid+'.mp4'),false);
  assert.throws(()=>mediaItems(BACKGROUND,[{slot:5}]));
});
