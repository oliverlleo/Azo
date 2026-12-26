const defaults = [
  {key:'vinicius', name:'Vinicius', role:'Engenheiro', marker:'3eef5a69-8bd0-41ce-a68d-a414eec370fb',
   bio:'Entre a primeira linha do desenho e a casa pronta, há decisões que precisam caber no canteiro. É nesse percurso que Vinicius aproxima a engenharia da arquitetura, pensando em como construir cada detalhe e no que ele representa para o orçamento.'},
  {key:'luana', name:'Luana', role:'Arquiteta', marker:'b64e58ae-7512-4a92-89bb-2165512cdda5',
   bio:'Para Luana, o projeto começa com uma conversa sobre a rotina de quem vai morar ali. Onde a família se reúne, como recebe os amigos e em que hora o sol entra na sala são pistas para desenhar os espaços da casa.'},
  {key:'bruna', name:'Bruna', role:'Arquiteta', marker:'79e731b6-0667-4fc4-8992-047f1ab859e7',
   bio:'Bruna olha para a casa na escala de quem a habita. A altura de uma bancada, a luz sobre a mesa e o encontro entre dois materiais são alguns dos detalhes que ligam as escolhas de arquitetura à experiência de morar.'}
];

export const TEAM_ID='azo-team-members';
export const GROUP_PHOTO='assets/images/team.webp';
export const TEAM_INTERVAL=12000;
export const PORTRAITS='site/assets/team/';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const filename=new RegExp('^'+uuid.source.slice(1,-1)+'(?:-'+uuid.source.slice(1,-1)+')?\\.(jpg|jpeg|png|webp|avif)$','i');
const original=key=>defaults.find(p=>p.key===key);

export function ownsPortrait(key,path) {
  if(!original(key) && !uuid.test(key))return false;
  const base=PORTRAITS+key+'/';
  return typeof path==='string' && path.startsWith(base) && filename.test(path.slice(base.length));
}

export function initialTeam() {
  return defaults.map(({key,name,role,bio})=>({
    key,name,role,bio,path:'',x:50,y:({vinicius:15,bruna:18})[key]??20
  }));
}

function validate(list) {
  const keys=new Set();
  const text=(s,max,required=true)=>typeof s==='string' && s.length<=max && (!required || !!s.trim());
  if(!Array.isArray(list))throw Error('Não foi possível ler os integrantes.');
  return list.map(({key,name,role,bio,path,x,y})=>{
    if(keys.has(key) || !(original(key)||uuid.test(key)))throw Error('Identificação de integrante inválida.');
    keys.add(key);
    if(!text(name,100)||!text(role,100)||!text(bio,1600,false))throw Error('Confira o nome, o cargo e a história.');
    if(!(original(key)&&path==='')&&!ownsPortrait(key,path))throw Error('Selecione uma foto para este integrante.');
    if(![x,y].every(v=>Number.isFinite(v)&&v>=0&&v<=100))throw Error('Enquadramento inválido.');
    return {key,name,role,bio,path,x,y};
  });
}

// Uma lista vazia salva é intencional. Somente o primeiro acesso usa o trio inicial.
export function readTeam(items) {
  if(items==null)return initialTeam();
  const entry=Array.isArray(items)&&items.find(i=>i?.key==='members'&&i.type==='team-members');
  return validate(entry?.value);
}
export function teamItems(list) {
  return [{key:'members',type:'team-members',value:validate(list)}];
}
export function portraitURL(member,publicURL) {
  return member.path ? publicURL(member.path) : new URL('../images/equipe/'+member.key+'.jpeg',import.meta.url).href;
}
const normalize=name=>name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
  .replace(/^(?:arq|eng)\.?\s+/,'');
export function findMember(mark,team) {
  const idMatch=team.find(person=>original(person.key)?.marker===mark.id);
  if(idMatch)return idMatch;
  const name=normalize(mark.name);
  const exact=team.find(person=>normalize(person.name)===name);
  if(exact)return exact;
  const first=team.filter(person=>normalize(person.name).split(' ')[0]===name);
  return first.length===1 ? first[0] : null;
}
export function teamLabel(mark,member) {
  return normalize(mark.name)===normalize(member.name) ? mark.name : member.name;
}
