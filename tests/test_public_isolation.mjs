import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {browserAuth} from '../assets/js/browser-auth.mjs';
import {references} from '../scripts/public-snapshot.mjs';

test('O site público não persiste, renova nem importa a sessão do Studio',()=>{
  const admin=browserAuth(true),visitor=browserAuth(false);
  assert.equal(admin.storageKey,'azo-admin-auth');
  assert.notEqual(visitor.storageKey,admin.storageKey);
  for(const flag of ['persistSession','autoRefreshToken','detectSessionInUrl']){
    assert.equal(visitor[flag],false);
    assert.equal(admin[flag],true);
  }
});

const html=async name=>(await readFile(new URL('../'+name+'.html',import.meta.url),'utf8')).replace(/\r\n/g,'\n');
test('A política do Studio permite os scripts previstos na prévia das oito páginas',async()=>{
  const admin=await html('admin/index');
  const policy=admin.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const scripts=policy.split('; ').find(s=>s.startsWith('script-src '));
  assert.match(scripts,/^script-src 'self'( 'sha256-[\w+/=]+')+$/);
  assert.ok(policy.includes("form-action 'none'"));
  for(const page of ['admin/index','index','projetos','servicos','projeto-arquitetonico','gestao-de-obras','interiores','contato','sobre']){
    for(const [,attrs,code] of (await html(page)).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
      if(attrs.includes('src=')||attrs.includes('application/ld+json'))continue;
      const hash=createHash('sha256').update(code).digest('base64');
      assert.ok(scripts.includes("'sha256-"+hash+"'"),page);
    }
  }
});

test('A cópia de conteúdo reúne apenas referências locais do bucket público e elimina duplicatas',()=>{
  const url='https://jjrsbbgnqfiezhokxbqz.supabase.co/storage/v1/object/public/azo-media/site/assets/a%20b.webp';
  const rows={projects:[{images:[{url,storagePath:'site/assets/a b.webp'}]}],site_pages:[{items:[{path:'site/assets/team/photo.jpg'}]}]};
  assert.deepEqual(references(rows),['site/assets/a b.webp','site/assets/team/photo.jpg']);
  assert.deepEqual(references({url:'https://example.test/other.png'}),[]);
  assert.throws(()=>references({path:'site/../other.png'}));
});
