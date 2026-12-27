// Controle de apresentação do Studio. A autorização de cada operação continua no banco.
export function createStudioSession(client, publish, {timeout=12000}={}) {
  let generation=0, allowedId=null, candidate=null, expiryTimer, closed=false;
  let lastCheck=0, recoveryId=null;
  let recoveryReady=false, saving=false;
  const cancel=()=>{
    recoveryReady=false;
    clearTimeout(expiryTimer);
    return ++generation;
  };

  function lock(reason) {
    cancel();
    allowedId=null;
    candidate=null;
    publish(null,null,reason);
  }

  async function verify(id,expiresAt,ticket) {
    // Somente o SDK trata o JWT. A identidade para a consulta vem do Auth.
    const {data,error}=await client.auth.getUser();
    if(ticket!==generation)return;
    if(error || !data?.user?.id || data.user.id!==id){
      lock('unverified');
      return;
    }
    const result=await client.from('admins').select('id,name,active').eq('id',data.user.id).maybeSingle();
    if(ticket!==generation)return;
    if(result.error)throw result.error;
    const admin=result.data;
    if(admin?.id!==id || admin.active!==true){
      lock('denied');
      return;
    }
    if(expiresAt<=Date.now()){
      lock('expired');
      return;
    }
    if(recoveryId===id){
      recoveryReady=true;
      publish(null,null,'recovery');
      return;
    }
    allowedId=id;
    lastCheck=Date.now();
    publish({...data.user,uid:id},admin,'verified');
  }

  async function check(session) {
    if(closed)return;
    const id=session?.user?.id;
    if(!id)return lock('signed-out');
    const expiresAt=Number(session.expires_at)*1000;
    if(!Number.isFinite(expiresAt)||expiresAt<=Date.now())return lock('expired');
    const ticket=cancel();
    candidate={user:{id},expires_at:session.expires_at};
    if(allowedId!==id){
      allowedId=null;
      publish(null,null,'checking');
    }
    expiryTimer=setTimeout(()=>lock('expired'),Math.min(expiresAt-Date.now(),2147483647));
    let timer;
    try {
      // Leitura fora do callback do Auth para não disputar a trava de renovação do SDK.
      await new Promise(resolve=>setTimeout(resolve,0));
      if(ticket!==generation)return;
      await Promise.race([
        verify(id,expiresAt,ticket),
        new Promise((_,reject)=>{timer=setTimeout(reject,timeout)})
      ]);
    } catch {
      if(ticket===generation)lock('unavailable');
    } finally {
      clearTimeout(timer);
    }
  }

  async function restore() {
    const ticket=generation;
    try {
      const {data,error}=await client.auth.getSession();
      if(ticket!==generation || closed)return;
      if(error)throw error;
      await check(data?.session);
    } catch {
      if(ticket===generation)lock('unavailable');
    }
  }

  function event(type,session) {
    if(type==='SIGNED_OUT'){
      recoveryId=null;
      return lock('signed-out');
    }
    if(type==='PASSWORD_RECOVERY' && session?.user?.id){
      recoveryId=session.user.id;
      allowedId=null;
      closed=false;
    }
    if(session?.user?.id!==recoveryId)recoveryId=null;
    return check(session);
  }

  function revalidate(force=false) {
    if(!candidate || !allowedId || closed)return;
    if(force || Date.now()-lastCheck>=60000)return check(candidate);
  }

  async function logout(scope='global') {
    closed=true;
    recoveryId=null;
    lock('signed-out');
    try {
      const {error}=await client.auth.signOut({scope});
      if(error)throw error;
    } catch {
      if(scope==='local')throw Error('Não foi possível confirmar o encerramento da recuperação.');
      // Manter o painel fechado mesmo se o provedor não confirmar a saída global.
      await client.auth.signOut({scope:'local'}).catch(()=>{});
      throw new Error('Saída global não confirmada. Confira a conexão e encerre as outras sessões.');
    }
  }
  async function resetPassword(password) {
    const id=recoveryId;
    if(!id || !recoveryReady || saving || candidate?.user.id!==id || closed)throw Error('Sessão de recuperação encerrada.');
    if(typeof password!=='string' || password.length<12)throw Error('Use pelo menos 12 caracteres.');
    const ticket=generation;
    saving=true;
    try{
      const {data,error}=await client.auth.getUser();
      if(error || data?.user?.id!==id || recoveryId!==id || ticket!==generation || candidate.expires_at*1000<=Date.now()){
        throw Error();
      }
      const result=await client.auth.updateUser({password});
      if(result.error)throw result.error;
    }catch{
      throw Error('Não foi possível atualizar a senha. Confira a validade do link e escolha uma nova senha.');
    }finally{
      saving=false;
    }
    try {await logout()}
    catch {throw Error('Senha alterada. Não foi possível confirmar o encerramento das outras sessões.')}
  }

  // Após uma saída explícita, só a iniciativa de entrar reabre esta aba.
  return {restore,event,revalidate,logout,resetPassword,cancelRecovery(){
    if(!recoveryReady || saving)throw Error('Recuperação indisponível.');
    return logout('local');
  },beginLogin(){closed=false;recoveryId=null}};
}
