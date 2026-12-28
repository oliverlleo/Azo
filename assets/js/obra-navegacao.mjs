// As obras usam a mesma marcação no site estático e na renderização no servidor.
export function siteNav(site, extraMenu = '') {
  const links = `<a href="${site('index.html')}">Início</a>
      <a href="${site('servicos.html')}">Serviços</a>
      <a href="${site('projetos.html')}">Projetos</a>
      <a href="${site('index.html#metodo')}">Como trabalhamos</a>
      <a href="${site('sobre.html')}">Sobre</a>`;
  return `<header class="site-header">
    <a class="brand" href="${site('index.html')}" aria-label="AZO — início"><img src="${site('assets/images/logo-azo.png')}" alt="AZO Criação &amp; Construção" width="760" height="213"></a>
    <nav class="nav" aria-label="Navegação principal">
      ${links}${extraMenu}
      <a class="nav-cta" href="${site('contato.html')}">Solicitar orçamento<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path transform="rotate(-45 12 12)" d="M3 12h17m-7-7 7 7-7 7"></path></svg></a>
    </nav>
    <button type="button" class="menu-toggle" aria-label="Abrir menu" aria-expanded="false"><span></span></button>
  </header>
  <nav class="mobile-nav" inert aria-label="Navegação móvel">
    ${links}
    <a href="${site('contato.html')}">Solicitar orçamento</a>
    ${extraMenu}<small>Arquitetura · interiores · gestão de obras</small>
  </nav>`;
}

export function obraShortcuts(links) {
  return links ? `<nav class="obra-atalhos" aria-label="Navegação desta obra">${links}</nav>` : '';
}
