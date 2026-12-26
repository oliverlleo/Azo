import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {TEAM_INTERVAL,initialTeam,readTeam,teamItems,findMember,teamLabel,ownsPortrait,portraitURL} from '../assets/js/team-members.mjs';

const id='6c7fce32-67ab-4f22-bc60-8c3d91744945';
const path='site/assets/team/'+id+'/'+id+'-'+id+'.webp';
const extra={key:id,name:'Nome de teste',role:'Arquiteta',bio:'Texto de teste',path,x:50,y:35};

test('O primeiro acesso exibe os retratos originais e o ciclo de 12 segundos',()=>{
  const trio=readTeam(null);
  assert.deepEqual(trio.map(p=>p.name),['Vinicius','Luana','Bruna']);
  for(const p of trio)assert.ok(existsSync(new URL(portraitURL(p))));
  assert.equal(TEAM_INTERVAL,12000);
});

test('Inclusão, edição, reordenação e exclusão mantêm os registros independentes',()=>{
  const team=initialTeam();
  const next=[extra,team[1],{...team[0],name:'Nome atualizado',role:'Cargo atualizado',bio:'Um texto.\nOutro parágrafo.',y:17}];
  assert.deepEqual(readTeam(teamItems(next)),next);
  assert.deepEqual(readTeam(teamItems([extra])),[extra]);
  assert.deepEqual(readTeam(teamItems([])),[]);
  assert.throws(()=>readTeam([]));
  assert.throws(()=>teamItems([extra,extra]));
  assert.throws(()=>teamItems([{...extra,x:104}]));
  assert.throws(()=>teamItems([{...extra,role:' '}]));
  assert.equal(portraitURL(extra,p=>'media/'+p),'media/'+path);
});

test('Só admite arquivos do próprio integrante, incluindo WebP convertido',()=>{
  assert.ok(ownsPortrait(id,path));
  for(const unsafe of ['assets/images/team.webp',path.replace(id,'bruna'),path.replace(id,'../home'),path+'.svg','https://example.test/foto.jpg','']){
    assert.equal(ownsPortrait(id,unsafe),false);
    assert.throws(()=>teamItems([{...extra,path:unsafe}]));
  }
});

test('A identificação do grupo encontra o perfil correto e ignora pessoas removidas',()=>{
  const team=initialTeam();
  const tag={id:'3eef5a69-8bd0-41ce-a68d-a414eec370fb',name:'Eng. Vinicius'};
  assert.equal(findMember(tag,team).key,'vinicius');
  assert.equal(teamLabel(tag,team[0]),tag.name);
  assert.equal(findMember(tag,team.slice(1)),null);
  team[0].name='Vinícius Silva';
  assert.equal(teamLabel(tag,findMember(tag,team)),'Vinícius Silva');
  assert.equal(findMember({name:'Arq. Bruna',id:'outra-identificacao'},team).key,'bruna');
  assert.equal(findMember({name:'Arq. Nome de teste',id:'novo'},[extra]).key,id);
});

test('As duas rotas de Sobre usam os mesmos arquivos públicos, sem recursos da prévia',()=>{
  for(const page of ['../sobre.html','../sobre/index.html']){
    const html=readFileSync(new URL(page,import.meta.url),'utf8');
    assert.doesNotMatch(html,/assets\/preview|noindex|previa-sobre/);
    assert.match(html,/id="equipe" data-cms-ignore/);
    for(const [,src] of html.matchAll(/(?:href|src)="((?:\.\.\/)?assets\/[^"?]+)/g)){
      assert.ok(existsSync(new URL(src,new URL(page,import.meta.url))),src);
    }
  }
});
