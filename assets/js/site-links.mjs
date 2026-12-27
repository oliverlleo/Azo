// A prévia usa srcdoc. Avaliar caminhos relativos contra uma base HTTPS estável.
const base = 'https://www.azocc.com.br/';

export function validSiteLink(value,{media=false}={}) {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  if (!text || /[\u0000-\u001f\u007f\\]/.test(text) || text.startsWith('//')) return false;
  try {
    const url = new URL(text, base);
    if (url.username || url.password) return false;
    if (url.protocol === 'mailto:' || url.protocol === 'tel:') return !media && !!url.pathname;
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateEditorLink(value) {
  if (value && !validSiteLink(value)) {
    throw new Error('Use uma página do site, um endereço HTTPS, um e-mail (mailto) ou um telefone (tel).');
  }
}
