import { brand } from './brand.js';
import { state, data, t, icon, refresh } from './ui.js';

document.title=brand.title;
document.querySelector('link[rel=icon]').href=brand.icon;
const root = document.documentElement;
const header = document.getElementById('header');
const app = document.getElementById('app');
const tabs = document.getElementById('tabs');
const startup = document.getElementById('startup');
startup.dataset.started='';
// Photos share a single recovery path, including dynamically inserted cards.
// Keep the placeholder until the browser has decoded the replacement image.
const photoTimers=new WeakMap();
let photoAttempt=0;
function retryPhoto(image){
  clearTimeout(photoTimers.get(image));
  if(image.isConnected&&image.classList.contains('photo-pending')&&image.complete){
    // WebKit can reuse an aborted response without issuing a new request.
    const path=image.getAttribute('src').split('?')[0];
    image.src=path+'?retry='+(++photoAttempt);
  }
}
app.addEventListener('error',({target:image})=>{
  if(!image.matches('img[src^="img/"]'))return;
  image.classList.add('photo-pending');
  const delay=Number(image.dataset.retry)||900;
  image.dataset.retry=Math.min(delay*2,15000);
  clearTimeout(photoTimers.get(image));
  photoTimers.set(image,setTimeout(()=>retryPhoto(image),delay));
},true);
app.addEventListener('load',({target:image})=>{
  if(!image.matches('img.photo-pending')||!image.naturalWidth)return;
  clearTimeout(photoTimers.get(image));
  image.classList.remove('photo-pending');
  delete image.dataset.retry;
},true);
window.addEventListener('online',()=>app.querySelectorAll('img.photo-pending').forEach(retryPhoto));

const appearance = matchMedia('(prefers-color-scheme: dark)');
const storage = {
  read(key) { try {return JSON.parse(localStorage.getItem('ks-'+key))} catch {return null} },
  save(key,value) { try {localStorage.setItem('ks-'+key,JSON.stringify(value))} catch {} }
};
const modules = {
  home:'home', promise:'promise', explore:'explore', listing:'listing', booking:'booking',bookings:'booking',
  messages:'booking',account:'booking'
};
const theme = () => root.dataset.theme || (appearance.matches?'dark':'light');
const currentRoute = () => location.hash.slice(1) || 'home';
let cleanup, frame = 0;
function navigation(key) {
  const primary = ['home','explore','promise'];
  const active = key==='promise' ? key : key!=='home' && modules[key] ? 'explore' : 'home';
  const guest = ['explore','listing','bookings','messages','account'].includes(key);
  document.body.classList.toggle('with-tabs',guest);
  const switchTo = theme()==='dark'?'light':'dark';
  header.innerHTML = `<div class="navbar">
    <a class="wordmark" href="#home">${brand.lockup(state.lang,theme()==='dark')}</a>
    <nav id="nav">${primary.map(k=>`<a href="#${k}" ${active===k?'aria-current="page"':''}>${t(k)}</a>`).join('')}</nav>
    <div class="settings">
      ${guest?`<a class="desktop-account" href="#account" aria-label="${t('account')}" title="${t('account')}">${icon('user',20)}</a>`:''}
      <button id="language" lang="${state.lang==='ar'?'en':'ar'}">${icon('globe',18)}${t('language')}</button>
      <button id="theme" aria-label="${t(switchTo)}" title="${t(switchTo)}"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3.5V20.5A8.5 8.5 0 0 0 12 3.5Z" fill="currentColor"/></svg></button>
      <button id="menu" aria-controls="nav" aria-expanded="false" aria-label="${t('menu')}">${icon('menu',22)}</button>
    </div></div>`;
  tabs.innerHTML = guest ? `<nav class="tabbar">${['explore','bookings','messages','account'].map((k,i)=>
    `<a href="#${k}" ${(key==='listing'?'explore':key)===k?'aria-current="page"':''}>${icon(['search','calendar','message','user'][i],22)}${t(i===0?'tabExplore':k)}</a>`).join('')}</nav>` : '';
}
function closeMenu() {
  header.querySelector('#nav')?.classList.remove('open');
  header.querySelector('#menu')?.setAttribute('aria-expanded','false');
}
document.addEventListener('click',e=>{
  if (e.target.closest('#menu')) {
    const open = header.querySelector('#nav').classList.toggle('open');
    header.querySelector('#menu').setAttribute('aria-expanded',String(open));
  } else closeMenu();
  if (e.target.closest('#language')) {
    state.lang = state.lang==='ar'?'en':'ar';
    storage.save('lang',state.lang);
    refresh();
  }
  if (e.target.closest('#theme')) {
    state.theme = theme()==='dark'?'light':'dark';
    root.dataset.theme=state.theme;
    storage.save('theme',state.theme);
  }
  if (e.target.closest('#retry')) location.reload();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
document.addEventListener('submit',e=>e.preventDefault());
new MutationObserver(()=>navigation(state.route.split('-')[0])).observe(root,{attributes:true,attributeFilter:['data-theme']});
appearance.addEventListener('change',()=>navigation(state.route.split('-')[0]));
function fallback() {
  if (startup.isConnected) {
    window.dispatchEvent(new Event('startup-error'));
    return;
  }
  app.innerHTML=`<section class="wrap section"><h1>${t('loadError')}</h1><button class="btn" id="retry">${t('retry')}</button> <a class="btn secondary" href="#home">${t('home')}</a></section>`;
}
async function render(top=false) {
  const id=++frame;
  const key=state.route.split('-')[0];
  root.lang=state.lang;
  root.dir=state.lang==='ar'?'rtl':'ltr';
  document.body.dataset.page=key;
  navigation(key);
  try {
    const screen=await import('./'+(modules[key] || 'home')+'.js');
    const html=await screen.render(state.route);
    if(id!==frame)return;
    if(typeof cleanup==='function') cleanup();
    cleanup=null;
    const first=startup.isConnected;
    app.innerHTML=html;
    cleanup=screen.bind?.(app);
    if(first){
      // A later visit should have its own automatic attempt.
      const url=new URL(location.href);
      if(url.searchParams.has('ks-retry')){
        url.searchParams.delete('ks-retry');
        try { history.replaceState(history.state,'',url) } catch { /* Opaque host */ }
      }
    }
    if(top) { app.focus({preventScroll:true});window.scrollTo(0,0); }
    storage.save('filters',state.filters);
  } catch(error) {
    if(id!==frame)return;
    console.warn('Page unavailable',error);
    fallback();
  }
}
async function start(saved={}) {
  if ([...document.querySelectorAll('link[rel=stylesheet]')].some(link=>!link.sheet||link.hasAttribute('data-failed'))) {
    fallback();
    return;
  }
  Object.assign(state,{lang:storage.read('lang')||'ar',filters:storage.read('filters')||{},calc:{},
    booking:{step:0},theme:storage.read('theme'),route:currentRoute()},saved || {});
  state.lang=state.lang==='en'?'en':'ar';
  if(root.dataset.theme)state.theme=root.dataset.theme;
  else if(['light','dark'].includes(state.theme))root.dataset.theme=state.theme;
  if(saved?.route && !location.hash && saved.route!=='home') location.hash=saved.route;
  else state.route=currentRoute();
  window.claude?.hot?.snapshot(()=>state);
  try {
    await Promise.all(['neighbourhoods','listings','bookings','messages'].map(async name=>{
      const response=await fetch('data/'+name+'.json');
      if(!response.ok)throw Error(name);
      data[name]=await response.json();
    }));
  } catch {fallback();return}
  window.addEventListener('hashchange',()=>{
    if(currentRoute()==='promise' && state.route!=='promise')state.promiseFrom=state.route;
    const moving=state.route.startsWith('explore') && currentRoute().startsWith('explore') && app.querySelector('.explore');
    state.route=currentRoute();
    if(moving)window.dispatchEvent(new Event('map-preset'));
    else render(true);
  });
  window.addEventListener('render',e=>render(e.detail));
  render();
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
