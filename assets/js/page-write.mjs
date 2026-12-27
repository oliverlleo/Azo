export function pageConflict(){
  return Error('O conteúdo mudou em outra sessão. Copie suas alterações e reabra a página antes de salvar.');
}

// O filtro e a alteração são executados no mesmo comando do banco.
export async function writePage(client,id,fields,expected) {
  const table=client.from('site_pages');
  const data={page:id,items:fields.items,updated_by:fields.updated_by,updated_at:fields.updated_at};
  let query;
  if(expected===null){
    query=table.insert({...data,id});
  }else{
    if(!expected || expected.id!==id || !Object.hasOwn(expected,'updated_at'))throw pageConflict();
    query=table.update(data).eq('id',id);
    query=expected.updated_at===null ? query.is('updated_at',null) : query.eq('updated_at',expected.updated_at);
  }
  const {data:saved,error}=await query.select('id,updated_at').maybeSingle();
  if(error && error.code!=='23505')throw error;
  if(error || !saved)throw pageConflict();
  return saved;
}

export function mergePageText(fields,stored){
  const current=new Map(stored.map(item=>[item.key,item.value]));
  const changes=new Map();
  for(const {key,type,value,original,initial} of fields){
    if(value===initial)continue;
    const remote=current.get(key)??original;
    if(remote!==initial && remote!==value)throw pageConflict();
    changes.set(key,{key,type,value,original});
  }
  const next=stored.filter(item=>!changes.has(item.key));
  for(const {key,type,value,original} of changes.values()){
    if(value!==original)next.push({key,type,value});
  }
  return next;
}
