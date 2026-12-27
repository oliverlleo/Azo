// Node 22+. Somente conteúdo do site publicamente legível. Nunca recebe credenciais administrativas.
import {readFile,writeFile,mkdir,realpath,copyFile} from 'node:fs/promises';
import {resolve,relative,join,isAbsolute,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const root=fileURLToPath(new URL('../',import.meta.url));
const origin='https://jjrsbbgnqfiezhokxbqz.supabase.co';
const base=origin+'/storage/v1/object/public/azo-media/';
const digest=data=>createHash('sha256').update(data).digest('hex');
const tables={
  site_pages:'id,page,items',
  assets:'id,path,url,storage_path,file_name,content_type,size',
  projects:'id,title,category,description,sort_order,published,images,cover_url,cover_alt',
  project_settings:'id,builtin_key,title,category,description,sort_order,published'
};
const allowed=/^(?:index|servicos|interiores|gestao-de-obras|projeto-arquitetonico|contato|sobre|projetos|azo-team-members|azo-portfolio-slides|azo-(?:project-(?:cover|photo|order)|portfolio-video)-[\w-]+)$/;
async function readPublic(key){
  const result={};
  for(const [table,select] of Object.entries(tables)){
    const rows=result[table]=[];
    for(let offset=0; ;){
      const query=new URLSearchParams({select,order:'id',limit:100,offset});
      if(table==='projects')query.set('published','eq.true');
      const res=await fetch(origin+'/rest/v1/'+table+'?'+query,{
        headers:{apikey:key},redirect:'error',signal:AbortSignal.timeout(30000)
      });
      if(!res.ok)throw Error(table+' HTTP '+res.status);
      const batch=await res.json();
      if(!batch.length)break;
      rows.push(...batch.filter(r=>table!=='site_pages'||allowed.test(r.id)));
      offset+=batch.length;
      if(offset>10000)throw Error('Limite de linhas excedido');
    }
  }
  if(!result.site_pages.some(p=>p.id==='index') || !result.assets.length || !result.projects.length)
    throw Error('Cópia incompleta. Verifique o acesso público do site.');
  return result;
}

export function references(rows){
  const paths=new Set();
  function visit(v){
    if(v && typeof v==='object')return Object.values(v).forEach(visit);
    if(typeof v!=='string')return;
    const path=v.startsWith(base)?decodeURIComponent(v.slice(base.length).split(/[?#]/)[0]):v;
    if(!path.startsWith('site/'))return;
    if(path.split('/').some(s=>!s||s==='.'||s==='..'||/[\\\x00-\x1f]/.test(s)))throw Error('Referência inválida');
    paths.add(path);
  }
  visit(rows);
  return [...paths].sort();
}

async function download(path){
  for(let attempt=0; ;attempt++){
    try{
      const res=await fetch(base+path.split('/').map(encodeURIComponent).join('/'),{
        redirect:'error',signal:AbortSignal.timeout(90000)
      });
      if(!res.ok || !/^(image|video)\//.test(res.headers.get('content-type')||''))throw Error('HTTP '+res.status);
      let size=0;
      const chunks=[];
      for await(const chunk of res.body){
        size+=chunk.length;
        if(size>80*1024*1024)throw Error('Arquivo acima do limite');
        chunks.push(chunk);
      }
      if(!size)throw Error('Mídia vazia');
      return Buffer.concat(chunks);
    }catch(error){
      if(attempt>=2)throw error;
      await new Promise(r=>setTimeout(r,1000*(attempt+1)));
    }
  }
}
async function outside(path){
  const absolute=await realpath(path);
  const rel=relative(await realpath(root),absolute);
  if(!isAbsolute(rel)&&!rel.startsWith('..'+sep)&&rel!=='..')throw Error('Use uma pasta fora do repositório.');
  return absolute;
}
async function snapshot(parent){
  const cfg=await readFile(join(root,'assets/js/supabase-config.js'),'utf8');
  const key=cfg.match(/const supabaseKey = '(sb_publishable_[\w-]+)'/)[1];
  const rows=await readPublic(key);
  const dir=join(await outside(parent),'azo-publico-'+new Date().toISOString().replace(/[:.]/g,'-'));
  await mkdir(dir,{mode:0o700});
  console.log(dir);
  const entries=references(rows).map(path=>({path}));
  let cursor=0;
  async function worker(){
    while(cursor<entries.length){
      const entry=entries[cursor++];
      const data=await download(entry.path);
      entry.sha256=digest(data);
      entry.size=data.length;
      await writeFile(join(dir,entry.sha256),data,{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e});
    }
  }
  await Promise.all([worker(),worker()]);
  if(JSON.stringify(rows)!==JSON.stringify(await readPublic(key)))throw Error('O conteúdo mudou durante a cópia. Execute novamente.');
  const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const json=JSON.stringify({commit,rows,entries},null,2);
  await writeFile(join(dir,'snapshot.json'),json);
  await writeFile(join(dir,'snapshot.sha256'),digest(json));
  await verify(dir);
}

export async function verify(folder,restore){
  const dir=await outside(folder);
  const json=await readFile(join(dir,'snapshot.json'));
  if(digest(json)!==await readFile(join(dir,'snapshot.sha256'),'utf8'))throw Error('Manifesto divergente');
  const {rows,entries}=JSON.parse(json);
  if(JSON.stringify(references(rows))!==JSON.stringify(entries.map(e=>e.path)))throw Error('Lista de mídia incompleta');
  let dest;
  if(restore){
    dest=join(await outside(restore),'restauracao-'+Date.now());
    await mkdir(dest,{mode:0o700});
    console.log(dest);
  }
  let bytes=0;
  for(const {path,sha256,size} of entries){
    if(!/^[a-f0-9]{64}$/.test(sha256))throw Error('Identificador inválido');
    let file=join(dir,sha256);
    if(dest){
      if(path.split('/').some(s=>/[<>:"|?*]|[. ]$/.test(s)))throw Error('Nome incompatível com restauração');
      const target=resolve(dest,path);
      if(!target.startsWith(dest+sep))throw Error('Destino inválido');
      await mkdir(resolve(target,'..'),{recursive:true});
      await copyFile(file,target,1);
      file=target;
    }
    const content=await readFile(file);
    if(content.length!==size||digest(content)!==sha256)throw Error('Mídia divergente');
    bytes+=size;
  }
  if(dest)for(const key of Object.keys(tables)){
    const file=join(dest,key+'.json');
    await writeFile(file,JSON.stringify(rows[key]));
    if(digest(await readFile(file))!==digest(JSON.stringify(rows[key])))throw Error('Dados divergentes');
  }
  console.log({...Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v.length])),files:entries.length,bytes});
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const [mode,folder,parent]=process.argv.slice(2);
  if(mode==='create'&&folder)await snapshot(folder);
  else if(mode==='verify'&&folder)await verify(folder);
  else if(mode==='restore'&&folder&&parent)await verify(folder,parent);
  else throw Error('Use create PASTA, verify COPIA ou restore COPIA PASTA. Os diretórios devem existir fora do site.');
}
