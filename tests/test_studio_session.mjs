import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudioSession} from '../assets/js/studio-session.mjs';

const session=(id='ana')=>({user:{id},expires_at:Math.floor(Date.now()/1000)+1800});
function setup(t){
  const state={id:'ana',member:{id:'ana',active:true},events:[],requests:[],signouts:[]};
  const auth={
    getUser:async()=>({data:{user:{id:state.id}}}),
    getSession:async()=>({data:{session:session()}}),
    signOut:async({scope})=>{state.signouts.push(scope);return {}}
  };
  const client={auth,from(table){
    assert.equal(table,'admins');
    return {
      select(fields){assert.equal(fields,'id,name,active');return this},
      eq(key,value){state.requests.push([key,value]);return this},
      async maybeSingle(){return {data:state.member}}
    };
  }};
  const gate=createStudioSession(client,(user,admin,status)=>{
    state.events.push(status);
    state.user=user;
    state.admin=admin;
  },{timeout:150});
  t.after(()=>gate.event('SIGNED_OUT',null));
  return {gate,state,auth};
}

test('A recuperação só exibe o formulário e aguarda a confirmação do titular',async t=>{
  const {gate,state,auth}=setup(t);
  let changes=0;
  auth.updateUser=async()=>{changes++;return {}};
  await gate.restore();
  await assert.rejects(gate.resetPassword('exemplo-local'),/encerrada/);
  await gate.event('PASSWORD_RECOVERY',session());
  assert.equal(state.events.at(-1),'recovery');
  assert.equal(state.user,null);
  await assert.rejects(gate.resetPassword('curta'),/12 caracteres/);
  assert.equal(changes,0);
  await gate.resetPassword('exemplo-local');
  assert.equal(changes,1);
  assert.deepEqual(state.signouts,['global']);
  await assert.rejects(gate.resetPassword('exemplo-local'),/encerrada/);
});

test('Recuperação cancelada, sem vínculo ativo ou com mudança de identidade não grava',async t=>{
  const {gate,state,auth}=setup(t);
  let changes=0;
  auth.updateUser=async()=>{changes++;return {}};
  state.member.active=false;
  await gate.event('PASSWORD_RECOVERY',session());
  await assert.rejects(gate.resetPassword('exemplo-local'));
  state.member.active=true;
  await gate.event('PASSWORD_RECOVERY',session());
  state.id='bia';
  await assert.rejects(gate.resetPassword('exemplo-local'));
  await gate.logout();
  await assert.rejects(gate.resetPassword('exemplo-local'));
  assert.equal(changes,0);
});

test('Cancelar a recuperação não encerra as demais sessões da conta',async t=>{
  const {gate,state}=setup(t);
  await gate.event('PASSWORD_RECOVERY',session());
  await gate.cancelRecovery();
  assert.deepEqual(state.signouts,['local']);
  await assert.rejects(gate.resetPassword('exemplo-local'));
});

test('Visitante e sessão vencida não inicializam o Studio',async t=>{
  const {gate,state}=setup(t);
  await gate.event('INITIAL_SESSION',null);
  assert.equal(state.user,null);
  await gate.event('SIGNED_IN',{...session(),expires_at:1});
  assert.equal(state.events.at(-1),'expired');
  assert.equal(state.requests.length,0);
});

test('Conta comum, sem associação administrativa ou inativa não recebe o painel',async t=>{
  const {gate,state}=setup(t);
  for(const member of [null,{id:'ana'},{id:'ana',active:false},{id:'bia',active:true}]){
    state.member=member;
    await gate.event('SIGNED_IN',session());
    assert.equal(state.events.at(-1),'denied');
    assert.equal(state.user,null);
  }
});

test('Quando a identidade muda durante a validação, a consulta de perfil não é executada',async t=>{
  const {gate,state}=setup(t);
  state.id='bia';
  await gate.restore();
  assert.equal(state.events.at(-1),'unverified');
  assert.deepEqual(state.requests,[]);
});

test('Administrador ativo confirmado, renovação e desativação posterior',async t=>{
  const {gate,state}=setup(t);
  await gate.restore();
  assert.equal(state.user.uid,'ana');
  assert.deepEqual(state.requests,[['id','ana']]);
  await gate.event('TOKEN_REFRESHED',session());
  assert.equal(state.events.at(-1),'verified');
  state.member={id:'ana',active:false};
  await gate.revalidate(true);
  assert.equal(state.user,null);
  assert.equal(state.events.at(-1),'denied');
});

test('A saída invalida respostas pendentes e solicita o encerramento global',async t=>{
  const {gate,state,auth}=setup(t);
  await gate.restore();
  const waiting=Promise.withResolvers(),started=Promise.withResolvers();
  auth.getUser=()=>{started.resolve();return waiting.promise};
  const pending=gate.revalidate(true);
  await started.promise;
  const out=gate.logout();
  assert.equal(state.user,null);
  waiting.resolve({data:{user:{id:'ana'}}});
  await Promise.all([pending,out]);
  assert.equal(state.user,null);
  assert.deepEqual(state.signouts,['global']);
});

test('Uma falha na saída global mantém a interface bloqueada e tenta saída local',async t=>{
  const {gate,state,auth}=setup(t);
  await gate.restore();
  auth.signOut=async({scope})=>{state.signouts.push(scope);return {error:new Error()}};
  await assert.rejects(gate.logout(),/não confirmada/);
  await gate.event('TOKEN_REFRESHED',session());
  assert.equal(state.user,null);
  assert.deepEqual(state.signouts,['global','local']);
  await gate.event('SIGNED_IN',session());
  assert.equal(state.user,null);
  gate.beginLogin();
  await gate.event('SIGNED_IN',session());
  assert.equal(state.user.id,'ana');
});

test('Erro do provedor e encerramento comunicado pelo SDK retiram o acesso',async t=>{
  const {gate,state,auth}=setup(t);
  await gate.restore();
  await gate.event('SIGNED_OUT',null);
  assert.equal(state.user,null);
  auth.getUser=async()=>{throw Error('offline')};
  await gate.event('SIGNED_IN',session());
  assert.equal(state.events.at(-1),'unavailable');
  assert.equal(state.user,null);
});
