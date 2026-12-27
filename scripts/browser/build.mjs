// npm ci --ignore-scripts && npm run build
import {build} from 'esbuild';
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('.',import.meta.url));
const output=resolve(root,'../../assets/vendor/azo');
const packages=new Set();
await mkdir(output,{recursive:true});
for(const [file,contents] of Object.entries({
  supabase:"export {createClient} from '@supabase/supabase-js'",
  qr:"export {default} from 'qrcode'"
})){
  const result=await build({
    absWorkingDir:root,stdin:{contents,resolveDir:root},
    platform:'browser',format:'esm',bundle:true,minify:true,metafile:true,
    target:'es2022',charset:'ascii',legalComments:'eof',
    outfile:join(output,file+'.mjs'),write:false
  });
  for(const name of Object.keys(result.metafile.inputs)){
    const p=name.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
    if(p)packages.add(p[1]);
  }
  for(const out of result.outputFiles)await writeFile(out.path,out.contents);
}
const licenses=[];
for(const name of [...packages].sort()){
  const folder=join(root,name);
  const info=JSON.parse(await readFile(join(folder,'package.json'),'utf8'));
  const license=(await readdir(folder)).find(f=>/^licen[sc]e(\.(md|txt))?$/i.test(f));
  if(!license)throw Error('Falta a licença de '+name);
  const body=await readFile(join(folder,license),'utf8');
  licenses.push(info.name+' '+info.version+'\n'+body.trim().replace(/\r/g,'').replace(/[ \t]+$/gm,''));
}
await writeFile(join(output,'LICENSES.txt'),licenses.join('\n\n')+'\n');
