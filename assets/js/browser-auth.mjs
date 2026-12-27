// Páginas públicas e a prévia do editor não usam a sessão do Studio.
export function browserAuth(studio){
  return {
    persistSession:studio,
    autoRefreshToken:studio,
    detectSessionInUrl:studio,
    storageKey:studio?'azo-admin-auth':'azo-public'
  };
}
