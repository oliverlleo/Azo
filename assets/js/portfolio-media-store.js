import {supabase,supabaseConfig} from './firebase-config.js';
import {readMedia} from './portfolio-media.mjs';

export const publicUrl = path => supabase.storage.from(supabaseConfig.bucket).getPublicUrl(path).data.publicUrl;

export async function loadMedia(id) {
  const {data,error} = await supabase.from('site_pages').select('items').eq('id',id).maybeSingle();
  if (error) throw error;
  return readMedia(id,data?.items);
}
