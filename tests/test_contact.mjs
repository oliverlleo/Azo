import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const root=new URL('../contato.html',import.meta.url);
const folder=new URL('../contato/index.html',import.meta.url);
const html=readFileSync(root,'utf8');

test('As duas rotas de Contato mantêm os mesmos campos e recursos públicos',()=>{
  const nested=readFileSync(folder,'utf8');
  assert.equal(nested.replace(/(href|src)="\.\.\//g,'$1="'),html);
  assert.doesNotMatch(html,/assets\/preview|noindex|previa-contato/);
  for(const page of [root,folder]){
    const source=readFileSync(page,'utf8');
    for(const [,path] of source.matchAll(/(?:href|src)="((?:\.\.\/)?assets\/[^"?]+)/g)){
      assert.ok(existsSync(new URL(path,page)),path);
    }
  }
});

test('As duas etapas mantêm os dados do orçamento e somente a situação é opcional',()=>{
  const form=html.match(/<form\b[^>]*id="lead-form"[^>]*>([\s\S]*?)<\/form>/)[1];
  const steps=form.split(/<div class="form-step(?: active)?">/).slice(1);
  const fields=steps.map(step=>[...step.matchAll(/<(?:input|textarea|select)\b[^>]*>/g)].map(([field])=>{
    const id=field.match(/\bid="([^"]+)"/)[1];
    assert.ok(step.includes('for="'+id+'"'),'Rótulo ausente para '+id);
    return [field.match(/\bname="([^"]+)"/)[1],/\brequired\b/.test(field)];
  }));
  assert.deepEqual(fields,[
    [['Nome',true],['WhatsApp',true],['E-mail',true]],
    [['Serviço',true],['Imóvel',true],['Cidade',true],['Situação atual',false]]
  ]);
});
