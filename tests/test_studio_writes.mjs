import test from 'node:test';
import assert from 'node:assert/strict';
import {mergePageText,writePage} from '../assets/js/page-write.mjs';
import {validateMedia} from '../assets/js/upload-policy.mjs';

const field={key:'title',type:'text',value:'Novo',initial:'Anterior',original:'Original'};
const photo={key:'photo',type:'image-position',value:[0,50]};
test('Edição de texto preserva imagem, ordem e edições alheias em outros campos',()=>{
  const kept={key:'sub',type:'text',value:'Outro editor'};
  const stored=[photo,kept,{key:'title',value:'Anterior'}];
  const fields=[field,{...field,key:'sub',value:'Anterior'}];
  assert.deepEqual(mergePageText(fields,stored),[photo,kept,{key:'title',type:'text',value:'Novo'}]);
  assert.deepEqual(mergePageText([{...field,value:'Original'}],stored),[photo,kept]);
});
test('O mesmo texto editado em duas abas requer revisão antes de gravar',()=>{
  assert.throws(()=>mergePageText([field],[{key:'title',value:'Diferente'}]),/outra sessão/);
});
test('Gravação condicional exige a mesma página e versão, sem segunda tentativa incondicional',async()=>{
  const calls=[];
  const fake={from(t){assert.equal(t,'site_pages');return this},
    update(d){calls.push(d);return this},eq(k,v){calls.push([k,v]);return this},
    select(){return this},async maybeSingle(){return {data:null}}};
  const old={id:'index',updated_at:'2026-12-20T17:11:01.001Z'};
  await assert.rejects(writePage(fake,'index',{items:[photo],extra:true,id:'other'},old),/outra sessão/);
  assert.deepEqual(calls.slice(1),[['id','index'],['updated_at',old.updated_at]]);
  assert.deepEqual(Object.keys(calls[0]).sort(),['items','page','updated_at','updated_by']);
  await assert.rejects(writePage(fake,'outra',{},old),/outra sessão/);
  assert.equal(calls.length,3);
});
test('Dois cadastros da mesma página não substituem a primeira gravação',async()=>{
  let saved;
  const fake={from(){return this},insert(d){this.data=d;return this},select(){return this},
    async maybeSingle(){if(saved)return {error:{code:'23505'}};saved=this.data;return {data:saved}}};
  await writePage(fake,'index',{items:[photo]},null);
  await assert.rejects(writePage(fake,'index',{items:[]},null),/outra sessão/);
  assert.deepEqual(saved.items,[photo]);
});
test('Arquivo vazio, grande demais ou divergente do tipo declarado é recusado antes do envio',async()=>{
  await assert.rejects(validateMedia({size:0},'a.png'),/80 MB/);
  await assert.rejects(validateMedia({size:83886081},'a.mp4'),/80 MB/);
  const file=new Blob(['RIFF1234WEBP'],{type:'image/webp'});
  await validateMedia(file,'a.webp');
  await assert.rejects(validateMedia(file,'a.gif'),/formato/);
  await assert.rejects(validateMedia(new Blob([file],{type:'video/mp4'}),'a.mp4'),/formato/);
});
