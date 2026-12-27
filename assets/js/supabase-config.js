import { uploadMedia } from './image-upload.js';
import { writePage } from './page-write.mjs';
import { createStudioSession } from './studio-session.mjs?v=2';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.121.0';

const supabaseUrl = 'https://jjrsbbgnqfiezhokxbqz.supabase.co';
const supabaseKey = 'sb_publishable_8LlV4bOH3d_axQBQLlHVkA_arQl6nu-';
const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'azo-admin-auth'
  }
});

const TABLES = {
  admins: 'admins',
  sitePages: 'site_pages',
  assets: 'assets',
  projects: 'projects',
  projectSettings: 'project_settings'
};
const BUCKET = 'azo-media';

function normalizeUser(user) {
  if (!user) return null;
  if (!user.uid) {
    try { Object.defineProperty(user, 'uid', { value:user.id, enumerable:true, configurable:true }); }
    catch { try { user.uid = user.id; } catch {} }
  }
  return user;
}

function tableName(name) {
  const value = TABLES[name];
  if (!value) throw new Error(`Coleção desconhecida: ${name}`);
  return value;
}

function toClient(collectionName, row = {}) {
  if (!row) return row;
  if (collectionName === 'sitePages') return { ...row, updatedAt:row.updated_at ?? row.updatedAt, updatedBy:row.updated_by ?? row.updatedBy };
  if (collectionName === 'assets') return { ...row, storagePath:row.storage_path ?? row.storagePath, fileName:row.file_name ?? row.fileName, contentType:row.content_type ?? row.contentType, updatedAt:row.updated_at ?? row.updatedAt, updatedBy:row.updated_by ?? row.updatedBy };
  if (collectionName === 'projects') return { ...row, order:row.sort_order ?? row.order, coverUrl:row.cover_url ?? row.coverUrl, coverAlt:row.cover_alt ?? row.coverAlt, createdAt:row.created_at ?? row.createdAt, updatedAt:row.updated_at ?? row.updatedAt, updatedBy:row.updated_by ?? row.updatedBy };
  if (collectionName === 'projectSettings') return { ...row, builtinKey:row.builtin_key ?? row.builtinKey, order:row.sort_order ?? row.order, updatedAt:row.updated_at ?? row.updatedAt, updatedBy:row.updated_by ?? row.updatedBy };
  if (collectionName === 'admins') return { ...row, createdAt:row.created_at ?? row.createdAt, updatedAt:row.updated_at ?? row.updatedAt };
  return row;
}

function timestampValue(value) {
  return value && value.__serverTimestamp === true ? new Date().toISOString() : value;
}

function toDb(collectionName, input = {}) {
  const maps = {
    sitePages:{ updatedAt:'updated_at', updatedBy:'updated_by' },
    assets:{ storagePath:'storage_path', fileName:'file_name', contentType:'content_type', updatedAt:'updated_at', updatedBy:'updated_by' },
    projects:{ order:'sort_order', coverUrl:'cover_url', coverAlt:'cover_alt', createdAt:'created_at', updatedAt:'updated_at', updatedBy:'updated_by' },
    projectSettings:{ builtinKey:'builtin_key', order:'sort_order', updatedAt:'updated_at', updatedBy:'updated_by' },
    admins:{ createdAt:'created_at', updatedAt:'updated_at' }
  };
  const map = maps[collectionName] || {};
  const row = {};
  for (const [key, raw] of Object.entries(input)) row[map[key] || key] = timestampValue(raw);
  return row;
}

function makeDocSnapshot(collectionName, id, row) {
  return { id, exists:()=>Boolean(row), data:()=>row ? toClient(collectionName,row) : undefined };
}
function makeQuerySnapshot(collectionName, rows = []) {
  const docs = rows.map(row=>makeDocSnapshot(collectionName,String(row.id),row));
  return { docs, size:docs.length, empty:docs.length===0, forEach(callback){ docs.forEach(callback); } };
}

const db = { provider:'supabase' };
const storage = { provider:'supabase', bucket:BUCKET };
function collection(_db,name){ return { kind:'collection', name }; }
function doc(first,second,third){
  if(first?.kind==='collection') return { kind:'doc', collectionName:first.name, id:second || crypto.randomUUID() };
  return { kind:'doc', collectionName:second, id:third || crypto.randomUUID() };
}
async function getDoc(refDoc){
  const {data,error}=await supabase.from(tableName(refDoc.collectionName)).select('*').eq('id',refDoc.id).maybeSingle();
  if(error) throw error;
  return makeDocSnapshot(refDoc.collectionName,refDoc.id,data);
}
async function getDocs(refCollection){
  const {data,error}=await supabase.from(tableName(refCollection.name)).select('*');
  if(error) throw error;
  return makeQuerySnapshot(refCollection.name,data||[]);
}
async function setDoc(refDoc,payload,options={}){
  const table=tableName(refDoc.collectionName);
  const data={...toDb(refDoc.collectionName,payload),id:refDoc.id};
  if(table==='site_pages' && Object.hasOwn(options,'expected')){
    return writePage(supabase,refDoc.id,data,options.expected);
  }
  if(options?.merge){
    const update={...data}; delete update.id;
    const {data:updated,error:updateError}=await supabase.from(table).update(update).eq('id',refDoc.id).select('id');
    if(updateError) throw updateError;
    if(updated?.length) return;
  }
  const {error}=await supabase.from(table).upsert(data,{onConflict:'id'});
  if(error) throw error;
}
async function deleteDoc(refDoc){
  const {error}=await supabase.from(tableName(refDoc.collectionName)).delete().eq('id',refDoc.id);
  if(error) throw error;
}
function serverTimestamp(){ return {__serverTimestamp:true}; }

const authListeners=new Set();
let currentUser=null, currentAdmin=null, status='checking';
const auth={
  get currentUser(){return currentUser},
  get admin(){return currentAdmin},
  get status(){return status},
  cancelRecovery(){return studio.cancelRecovery()},
  resetPassword(password){
    if(!studio || status!=='recovery')throw Error('Solicite um novo link de recuperação.');
    return studio.resetPassword(password);
  }
};
function publish(user,admin=null,reason='signed-out'){
  currentUser=normalizeUser(user);
  currentAdmin=admin;
  status=reason;
  for(const listener of authListeners){
    try{listener(currentUser)}catch{console.error('[AZO] Falha ao atualizar a interface da sessão.')}
  }
}
const studio=document.getElementById('app-shell') ? createStudioSession(supabase,publish) : null;
const authReady=studio ? studio.restore().then(()=>currentUser) : supabase.auth.getSession().then(({data,error})=>{
  if(!error)currentUser=normalizeUser(data.session?.user||null);
  return currentUser;
}).catch(()=>null);
supabase.auth.onAuthStateChange((event,session)=>{
  if(studio)void studio.event(event,session);
  else publish(session?.user||null);
});
if(studio){
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)studio.revalidate(true)});
  window.addEventListener('pageshow',event=>{if(event.persisted)studio.revalidate(true)});
  setInterval(()=>{if(!document.hidden)studio.revalidate()},60000);
}
function onAuthStateChanged(_auth,callback){
  let active=true;
  let emitted=false;
  let lastUid=null;
  const emit=user=>{
    if(!active)return;
    const normalized=normalizeUser(user);
    const uid=normalized?.id||normalized?.uid||status;
    if(emitted&&uid===lastUid)return;
    emitted=true;
    lastUid=uid;
    callback(normalized);
  };
  authListeners.add(emit);
  authReady.then(()=>emit(currentUser));
  return ()=>{active=false;authListeners.delete(emit);};
}
async function signInWithEmailAndPassword(_auth,email,password){
  studio?.beginLogin();
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  if(error) throw error;
  if(!studio)currentUser=normalizeUser(data.user||data.session?.user||null);
  return {user:currentUser};
}
async function signOut(){
  if(studio)return studio.logout();
  const {error}=await supabase.auth.signOut(); if(error) throw error; currentUser=null;
}
async function sendPasswordResetEmail(_auth,email){
  const redirectTo=new URL('./',location.href).href;
  const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo}); if(error) throw error;
}

function ref(_storage,fullPath){ return {fullPath}; }
function uploadBytesResumable(fileRef,file,metadata={}){
  const task={
    snapshot:{ref:fileRef,bytesTransferred:0,totalBytes:file.size},
    on(eventName,progress,error,complete){
      if(eventName!=='state_changed') throw new Error('Evento de upload não suportado.');
      queueMicrotask(async()=>{
        try{
          progress?.({bytesTransferred:0,totalBytes:file.size});
          const uploaded=await uploadMedia(supabase,BUCKET,fileRef.fullPath,file,{upsert:true,contentType:metadata.contentType||file.type,cacheControl:'31536000'});
          task.snapshot={ref:{fullPath:uploaded.path},bytesTransferred:uploaded.size,totalBytes:uploaded.size,
            fileName:uploaded.fileName,contentType:uploaded.contentType,size:uploaded.size};
          progress?.(task.snapshot); complete?.();
        }catch(uploadError){error?.(uploadError);}
      });
      return ()=>{};
    }
  };
  return task;
}
async function getDownloadURL(fileRef){ return supabase.storage.from(BUCKET).getPublicUrl(fileRef.fullPath).data.publicUrl; }
async function deleteObject(fileRef){ const {error}=await supabase.storage.from(BUCKET).remove([fileRef.fullPath]); if(error) throw error; }

const supabaseConfig={url:supabaseUrl,publishableKey:supabaseKey,projectRef:'jjrsbbgnqfiezhokxbqz',bucket:BUCKET};

export {supabase,supabaseConfig,auth,db,storage,collection,doc,getDoc,getDocs,setDoc,deleteDoc,serverTimestamp,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,ref,uploadBytesResumable,getDownloadURL,deleteObject,authReady};

const OBRAS_ASSET_VERSION='20260810-2238';
const isAdminRuntime=/\/admin\/?(?:index\.html)?$/i.test(location.pathname)||location.pathname.includes('/admin/');
if(isAdminRuntime){
  if(!document.querySelector('link[data-azo-obras-style]')){
    const style=document.createElement('link');
    style.rel='stylesheet';
    style.href=`./obras.css?v=${OBRAS_ASSET_VERSION}`;
    style.dataset.azoObrasStyle='1';
    document.head.appendChild(style);
  }
  import(`../../admin/obras.js?v=${OBRAS_ASSET_VERSION}`).catch(error=>console.warn('[AZO Studio] Módulo Obras indisponível.',error));
  import(`../../admin/obra-floorplan-bootstrap.js?v=${OBRAS_ASSET_VERSION}`).catch(error=>console.warn('[AZO Studio] Planta interativa indisponível.',error));
}else{
  import(`./obras-public.js?v=${OBRAS_ASSET_VERSION}`).catch(error=>console.warn('[AZO] Navegação de obras indisponível.',error));
}
