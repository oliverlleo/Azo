import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validSiteLink,validateEditorLink} from '../assets/js/site-links.mjs';
import {applyPageOverrides} from '../assets/js/cms-core.js';
import {onRequest as handle} from '../functions/_middleware.js';
import {onRequest as detail} from '../functions/obras/[slug].js';

const file = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const request = (method='GET',path='/obras/')=>new Request('https://example.org'+path,{method});

test('Os links do site e do painel seguem o mesmo contrato',()=>{
  const valid=['projetos.html','../sobre.html','#equipe','/obras/','https://wa.me/123','mailto:oi@example.org','tel:+123'];
  const invalid=['example:teste','//example.org','https://example@example.org/','file:teste','http://example.org/'];
  const attrs=new Map();
  const doc={querySelector:()=>({localName:'a',setAttribute:(k,v)=>attrs.set(k,v)})};
  const apply=value=>applyPageOverrides(doc,[{key:'attr:body>a::href',value}]);
  for(const link of valid){
    assert.equal(validSiteLink(link),true);
    assert.doesNotThrow(()=>validateEditorLink(link));
    apply(link);
    assert.equal(attrs.get('href'),link);
  }
  for(const link of invalid){
    assert.throws(()=>validateEditorLink(link));
    apply(link);
    assert.equal(attrs.get('href'),valid.at(-1));
  }
});

test('O campo de imagem mantém o tipo de elemento e os destinos de mídia',()=>{
  const attrs=new Map();
  const doc={querySelector:tag=>({localName:tag,removeAttribute:k=>attrs.delete(k),setAttribute:(k,v)=>attrs.set(k,v)})};
  const src='assets/images/team.webp';
  applyPageOverrides(doc,[{key:'image:img',url:src,alt:'Equipe'}]);
  applyPageOverrides(doc,[{key:'image:img',url:'tel:+123'},{key:'image:div',url:'fundo.webp'},{key:'attr:link::href',value:'pagina.html'}]);
  assert.deepEqual([...attrs],[['src',src],['alt','Equipe']]);
});

test('As respostas dinâmicas e estáticas permitem a prévia interna e compartilham as diretivas',async()=>{
  const rules=file('_headers');
  const res=await handle({request:request(),next:()=>new Response('página')});
  assert.equal(await res.text(),'página');
  for(const key of ['Content-Security-Policy','X-Frame-Options','X-Content-Type-Options','Referrer-Policy','Permissions-Policy']){
    assert.ok(res.headers.get(key));
    assert.ok(rules.includes(key+': '+res.headers.get(key)));
  }
  assert.match(res.headers.get('Content-Security-Policy'),/frame-ancestors 'self'/);
  assert.match(rules,/\/admin\/\*\s+Cache-Control: no-store/);
});

test('Rotas de leitura não executam a função para outros métodos',async()=>{
  for(const path of ['/obras','/obras/exemplo/','/sitemap.xml']){
    const res=await handle({request:request('POST',path),next:()=>assert.fail('chamada inesperada')});
    assert.equal(res.status,405);
    assert.equal(res.headers.get('allow'),'GET, HEAD');
    assert.equal(res.headers.get('Cache-Control'),'no-store');
  }
  const other=await handle({request:request('POST','/outra'),next:()=>new Response(null,{status:204})});
  assert.equal(other.status,204);
});

test('HEAD, redirecionamento, 404 e indisponibilidade preservam os metadados',async()=>{
  const head=await handle({request:request('HEAD'),next:()=>new Response('html',{headers:{'Content-Type':'text/html'}})});
  assert.equal(await head.text(),'');
  assert.equal(head.headers.get('Content-Type'),'text/html');
  const url='https://example.org/obras/casa/';
  const redirect=await handle({request:request(),next:()=>Response.redirect(url,302)});
  assert.equal(redirect.status,302);
  assert.equal(redirect.headers.get('Location'),url);
  for(const status of [404,503]){
    const result=await handle({request:request(),next:()=>new Response('Mensagem pública',{status})});
    assert.equal(result.status,status);
    assert.equal(result.headers.get('X-Content-Type-Options'),'nosniff');
  }
});

test('A página de Obras consulta apenas a lista explícita de campos de apresentação',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async url=>{
    const query=new URL(url).searchParams;
    calls.push(query);
    return Response.json(calls.length===1?[{title:'Casa de teste',slug:'casa',gallery:[]}]:[]);
  });
  const res=await detail({params:{slug:'casa'}});
  assert.equal(res.status,200);
  assert.match(await res.text(),/Casa de teste/);
  assert.equal(calls.length,2);
  for(const params of calls){
    assert.equal(params.get('published'),'eq.true');
    assert.equal(params.get('archived'),'eq.false');
    assert.ok(params.get('select') && !params.get('select').includes('*'));
  }
  const selected=new Set(calls[0].get('select').split(','));
  const fields=Array.from(file('functions/obras/[slug].js').matchAll(/\brow\.(\w+)/g),m=>m[1]);
  assert.deepEqual(selected,new Set(fields));
});
