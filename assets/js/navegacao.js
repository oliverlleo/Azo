// A mesma navegação atende as páginas estáticas e as obras montadas após a consulta.
(() => {
  function iniciar() {
    const header = document.querySelector('.site-header');
    const toggle = header?.querySelector('.menu-toggle');
    const mobile = document.querySelector('.mobile-nav');
    if (!toggle || !mobile) return;

    mobile.id ||= 'mobile-navigation';
    toggle.setAttribute('aria-controls', mobile.id);
    function setOpen(open) {
      mobile.classList.toggle('open', open);
      mobile.inert = !open;
      toggle.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
      document.body.classList.toggle('no-scroll', open);
    }
    function close() {
      if (mobile.classList.contains('open')) setOpen(false);
    }
    toggle.addEventListener('click', () => setOpen(!mobile.classList.contains('open')));
    header.querySelector('.brand')?.addEventListener('click', close);
    mobile.addEventListener('click', event => {
      if (event.target.closest('a')) close();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && mobile.classList.contains('open')) {
        close();
        toggle.focus();
      }
    });
    matchMedia('(max-width:1050px)').addEventListener('change', event => {
      if (!event.matches) close();
    });
    const syncHeader = () => header.classList.toggle('scrolled', scrollY > 24);
    syncHeader();
    window.addEventListener('scroll', syncHeader, {passive:true});
    window.addEventListener('pagehide', close);
  }

  if (document.getElementById('obra-public-root')) {
    window.addEventListener('azo:obra-ready', iniciar, {once:true});
  } else {
    iniciar();
  }
})();
