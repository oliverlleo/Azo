import {validPosition} from './image-position.mjs';

// Independent portfolio records preserve gallery order and project data.
export const COVER_PREFIX='azo-project-cover-';
export const COVER_RATIOS={featured:1.72,wide:2.6,carousel:1.45,list:1.7};
export const PORTFOLIO_SECTIONS=['exteriores','interiores'];
export const BUILTIN_PROJECTS=[
  {
    "key": "AS",
    "title": "CASA WK",
    "category": "ARQUITETÔNICO",
    "order": 10,
    "description": "Com 425 m², a Casa WK apresenta uma arquitetura contemporânea marcada pela imponência dos volumes e pela valorização dos espaços. O hall de entrada assume protagonismo na composição, estabelecendo uma chegada marcante à residência, enquanto as quatro suítes garantem conforto e privacidade aos moradores. Na área social, a integração dos ambientes favorece a amplitude e a continuidade espacial, potencializando a convivência. A implantação acompanha o desnível natural do terreno e explora a vista privilegiada como elemento norteador do projeto, estabelecendo uma relação harmoniosa."
  },
  {
    "key": "HL",
    "title": "CASA GH",
    "category": "ARQUITETÔNICO",
    "order": 20,
    "description": "Com 282 m², a Casa GH apresenta uma arquitetura térrea marcada pela horizontalidade e pela composição de volumes de linhas bem definidas. Implantada em um terreno de 1.000 m², a residência acompanha o desnível natural do lote, incorporando suas características à organização dos espaços e explorando o potencial da topografia para ampliar a área de lazer. A implantação estabelece uma relação equilibrada entre arquitetura e terreno, valorizando a integração dos ambientes e a experiência dos espaços externos."
  },
  {
    "key": "JT",
    "title": "CASA JT",
    "category": "ARQUITETÔNICO",
    "order": 30,
    "description": "Com 253 m², a Casa JT tem sua implantação orientada pelas características do terreno de esquina, incorporando o desnível natural à composição arquitetônica. Desenvolvida em um único pavimento, a residência valoriza a horizontalidade dos volumes e estabelece uma relação entre os ambientes internos e externos por meio dos dormitórios avarandados. O hall de entrada assume protagonismo na composição, marcando o acesso à residência e reforçando a imponência e a elegância da arquitetura."
  },
  {
    "key": "MN",
    "title": "CASA MN",
    "category": "ARQUITETÔNICO",
    "order": 40,
    "description": "Com 266 m², a Casa MN se desenvolve em dois pavimentos, implantada em um terreno de 1.000 m². A proposta aproveita a amplitude do lote para organizar os espaços de forma equilibrada, incorporando uma academia à residência como parte da dinâmica cotidiana dos moradores. A arquitetura busca conciliar funcionalidade e conforto, integrando ambientes que atendem às necessidades de convivência, descanso e bem-estar, com espaços pensados para ampliar a qualidade de vida."
  },
  {
    "key": "SE",
    "title": "CASA SE",
    "category": "ARQUITETÔNICO",
    "order": 50,
    "description": "Com 183 m², a Casa SE se desenvolve em dois pavimentos, com uma arquitetura contemporânea marcada por uma fachada de caráter mais reservado. As portas em madeira assumem protagonismo na composição, agregando textura e naturalidade à volumetria, ao mesmo tempo em que contribuem para a privacidade dos ambientes íntimos. A escolha dos materiais reforça a identidade visual da residência, estabelecendo um equilíbrio entre discrição, aconchego e sofisticação, em uma arquitetura que valoriza tanto a estética quanto a funcionalidade."
  },
  {
    "key": "EF",
    "title": "CASA PE",
    "category": "ARQUITETÔNICO",
    "order": 60,
    "description": "Com 417 m², a Casa PE tem sua implantação definida pelas características de um terreno de esquina com desnível, incorporando a topografia à concepção arquitetônica. Na fachada, a combinação entre a textura expressiva da pedra natural e a tonalidade acolhedora da madeira estabelece um diálogo entre robustez e sofisticação. A composição dos materiais, aliada à volumetria da residência, confere identidade à arquitetura e reforça sua presença no entorno, equilibrando imponência, naturalidade e elegância."
  }
];

export function sortPortfolioProjects(projects,order=[]){
 const positions=new Map(order.map((id,index)=>[id,index]));
 return [...projects].sort((a,b)=>{
  const priorityA=positions.get(a.id)??order.length;
  const priorityB=positions.get(b.id)??order.length;
  return priorityA-priorityB||a.order-b.order||a.title.localeCompare(b.title,'pt-BR')||a.id.localeCompare(b.id);
 });
}
export function coverId(kind,id){
 if(!['builtin','custom'].includes(kind)||typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(id))throw Error('Projeto inválido.');
 return COVER_PREFIX+kind+'-'+id;
}
export function safeCoverURL(value,origin){
 try{const u=new URL(value);return u.origin===origin&&u.pathname.startsWith('/storage/v1/object/public/azo-media/site/assets/project-covers/')?u.href:''}catch{return ''}
}
export function parseCover(row,origin){
 const item=Array.isArray(row?.items)?row.items.find(i=>i.key==='cover'&&i.type==='project-cover'):null;
 const v=item?.value;
 if(v?.mode==='gallery'&&typeof v.key==='string'&&v.key.length<=512)return {mode:'gallery',key:v.key};
 if(v?.mode==='upload'){const url=safeCoverURL(v.url,origin);if(url)return {mode:'upload',url}}
 return null;
}
export function portfolioDetails(setting,defaultOrder=100){
 const order=setting?.order ?? defaultOrder;
 return {
  section:setting?.section==='interiores'?'interiores':'exteriores',
  order:Number.isSafeInteger(order)&&order>=0?order:100,
  position:validPosition(setting?.position)?setting.position:null
 };
}
export function parseProjectPresentation(row,origin){
 const cover=parseCover(row,origin);
 const item=Array.isArray(row?.items)?row.items.find(i=>i.key==='presentation'&&i.type==='project-presentation'):null;
 if(!item&&!cover)return null;
 const value=item?.value;
 return {
  cover,
  section:value?.section==='interiores'?'interiores':'exteriores',
  order:Number.isSafeInteger(value?.order)&&value.order>=0?value.order:null,
  position:validPosition(value?.position)?value.position:null
 };
}
export function chooseCover(setting,photos,fallback=''){
 if(setting?.mode==='upload')return {url:setting.url,selected:true};
 if(setting?.mode==='gallery'){const photo=photos.find(p=>p.key===setting.key);if(photo)return {...photo,selected:true}}
 return {url:fallback||photos[0]?.url||'',selected:false};
}
