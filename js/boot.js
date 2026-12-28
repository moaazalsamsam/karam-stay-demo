// Independent of the module graph. A failed import (including a dependency)
// can remain rejected for the lifetime of the current document.
(() => {
  const panel = () => document.querySelector('#startup');
  // Some engines keep a CSSStyleSheet object even on a connection reset.
  window.addEventListener('error',event => {
    if(event.target.matches?.('link[rel=stylesheet]')) event.target.dataset.failed='';
  },true);
  const url = new URL(location.href);
  document.addEventListener('click', event => {
    if (!event.target.closest('#startup a')) return;
    event.preventDefault();
    location.reload();
  });

  let recovering = false;
  function recover() {
    if (recovering) return;
    recovering = true;
    panel().querySelector('[role=status]').textContent = 'تعذّر التحميل · Could not load';
    // Permit one automatic replacement, even without storage in an opaque frame.
    if (url.searchParams.has('ks-retry')) return;
    url.searchParams.set('ks-retry','1');
    const base = new URL('./',url).href;
    const files = new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name).filter(name => name.startsWith(base) && /\.(js|css|json)($|\?)/.test(name)));
    // Failed requests can be missing from WebKit's timing entries.
    for (const tag of document.querySelectorAll('script[src],link[data-failed]')) {
      files.add(tag.src || tag.href);
    }
    files.add(url.href);
    let pending = false, timer, delay = 700;
    async function check() {
      if (pending) return;
      pending = true;
      clearTimeout(timer);
      // A browser can stay "online" while the local file server is down.
      await Promise.all([...files].map(async file => {
        try {
          const response = await fetch(file,{cache:'no-cache'});
          if (response.ok) {
            await response.arrayBuffer();
            files.delete(file);
          }
        } catch { /* Keep only unavailable files for the next check. */ }
      }));
      if (!files.size) {
        url.hash = location.hash;
        location.replace(url.href);
        return;
      }
      pending = false;
      delay = Math.min(8000,delay*2);
      timer = setTimeout(check,delay);
    }
    window.addEventListener('online',check);
    timer = setTimeout(check,delay);
  }
  window.addEventListener('startup-error',recover,{once:true});
  document.addEventListener('DOMContentLoaded',() => {
    if (panel() && !panel().hasAttribute('data-started')) recover();
  });
})();
