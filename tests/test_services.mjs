import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const page=new URL('../servicos.html',import.meta.url);
const html=readFileSync(page,'utf8');

test('Serviços usa os arquivos do site e a foto de abertura identificada pelo Studio',()=>{
  assert.doesNotMatch(html,/assets\/preview|previa-servicos|noindex/);
  const hero=html.match(/<div class="svc-hero__background">\s*<img [^>]+>/)[0];
  const original=hero.match(/\bsrc="([^"]+)"/)[1];
  assert.match(hero,/data-cms-source="assets\/images\/servicos-hero\.webp"/);
  assert.ok(hero.includes('data-azo-managed-fallback="'+original+'"'));
  for(const [,src] of html.matchAll(/\b(?:href|src)="(assets\/[^"?]+)/g)){
    assert.ok(existsSync(new URL(src,page)),src);
  }
});

test('As abas correspondem aos mesmos três serviços e links do computador',()=>{
  const tabs=[...html.matchAll(/<button [^>]*role="tab"[^>]*>([^<]+)<sup\b/g)];
  const articles=[...html.matchAll(/<article class="feature-item">([\s\S]*?)<\/article>/g)];
  const destinations=['projeto-arquitetonico.html','interiores.html','gestao-de-obras.html'];
  assert.equal(tabs.length,destinations.length);
  assert.equal(articles.length,tabs.length);
  for(const [i,tab] of tabs.entries()){
    assert.ok(tab[0].includes('aria-controls="frente-painel-'+i+'"'));
    assert.ok(tab[1].trim());
    const targets=[...articles[i][1].matchAll(/<a [^>]*href="([^"]+)"/g)].map(match=>match[1]);
    assert.deepEqual(targets,Array(3).fill(destinations[i]));
    assert.ok(existsSync(new URL(destinations[i],page)));
  }
});
