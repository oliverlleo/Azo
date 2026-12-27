import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BUILTIN_PROJECTS} from '../assets/js/project-cover.mjs';
import {PROJECT_KEYS} from '../assets/js/project-photo-visibility.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('A vitrine da Home mantém as chaves dos originais e os mesmos nomes do editor',()=>{
  const html=read('index.html');
  const shots=[...html.matchAll(/<figure class="project-shot[^"]*"><img src="assets\/images\/projects\/(\w+)-1.webp" alt="([^"]+)"/g)];
  const buttons=[...html.matchAll(/<button class="project-thumb[^"]*" aria-label="([^"]+)"/g)];
  assert.deepEqual(BUILTIN_PROJECTS.map(p=>p.key),PROJECT_KEYS);
  assert.deepEqual(shots.map(([,key,name])=>[key.toUpperCase(),name]),BUILTIN_PROJECTS.map(p=>[p.key,p.title]));
  assert.deepEqual(buttons.map(([,name])=>name),BUILTIN_PROJECTS.map(p=>p.title));
  for(const p of BUILTIN_PROJECTS)assert.ok(p.description.trim() && p.category.trim());
});

test('As galerias de serviço usam os identificadores originais mesmo após renomear uma casa',()=>{
  const cards=['projeto-arquitetonico','interiores','gestao-de-obras'].flatMap(page=>
    [...read(page+'.html').matchAll(/class="case-card" data-gallery="([^"]+)"[\s\S]*?<h3>([^<]+)<\/h3>/g)]);
  assert.deepEqual(cards.map(([,key])=>key).sort(),[...PROJECT_KEYS].sort());
  for(const [,key,name] of cards)assert.equal(name,BUILTIN_PROJECTS.find(p=>p.key===key).title);
});
