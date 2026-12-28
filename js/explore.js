import {state,data,t,loc,bdi,money,quote,period,icon,img,badge,areaOf,refresh} from './ui.js';
import {mapMarkup,mount} from './maps.js';

const stays=['nightly','half','monthly','yearly'];
const types=['all','apt','villa','house','farm'];
const defaults={stay:'nightly',type:'all',min:0,max:500,bedrooms:0,guests:0};
const regions={syria:'exSyria',damascus:'exDamascus',rif:'exRif',aleppo:'exAleppo',daraa:'exDaraa'};
const counterKeys=['bedrooms','guests'];
let region, draft;

// Ignore old filter formats if a previously published demo used different options.
function readFilters(saved={}) {
  const values={...defaults};
  if(stays.includes(saved.stay))values.stay=saved.stay;
  if(types.includes(saved.type)&&saved.type!=='farm')values.type=saved.type;
  for (const [key,limit] of Object.entries({min:10000,max:10000,bedrooms:5,guests:10})) {
    if(Number.isInteger(saved[key])&&saved[key]>=0&&saved[key]<=limit)values[key]=saved[key];
  }
  if(values.min>values.max) {values.min=defaults.min;values.max=defaults.max}
  return values;
}
function matching(filters) {
  return data.listings.filter(l=>
    (filters.type==='all'||filters.type===l.type) &&
    l.price>=filters.min && l.price<=filters.max &&
    l.bedrooms>=filters.bedrooms && l.guests>=filters.guests);
}
function choices(key,values,selected) {
  return values.map(k=>`<button type="button" data-choice="${key}" value="${k}" aria-pressed="${k===selected}" ${k==='farm'?'disabled':''}>
    ${t(k==='all'?'exAll':k)}${k==='farm'?` <small>${t('exSoon')}</small>`:''}</button>`).join('');
}
function dialogBody() {
  return `<div class="filter-top"><h2 id="filter-title">${t('exFilters')}</h2><button type="button" class="circle" data-dismiss aria-label="${t('close')}">${icon('close')}</button></div>
    <div class="filter-body">
    ${[['type',types,'exType'],['stay',stays,'exStay']].map(([key,values,label])=>
      `<fieldset><legend>${t(label)}</legend><div class="choices">${choices(key,values,draft[key])}</div></fieldset>`).join('')}
    <fieldset><legend>${t('exPrice')}</legend>
      <div class="ex-range">${['min','max'].map(k=>`<label>${t(k==='min'?'exMin':'exMax')}
        <input type="number" dir="ltr" inputmode="numeric" min="0" max="10000" name="${k}" value="${draft[k]}" required></label>`).join('')}</div>
    </fieldset>
    ${counterKeys.map(k=>`<div class="ex-count"><span>${t(k)}</span><div>
      <button class="circle" type="button" data-step="-1" data-for="${k}" aria-label="${t(k)} −">${icon('minus',16)}</button>
      <output id="ex-${k}"></output>
      <button class="circle" type="button" data-step="1" data-for="${k}" aria-label="${t(k)} +">${icon('plus',16)}</button>
    </div></div>`).join('')}
    <div class="ex-power">${icon('solar')}<div>${t('power')}<small>${t('powerSub')}</small></div></div>
    </div>
    <div class="filter-actions"><button data-reset type="button">${t('exReset')}</button><button type="submit" class="btn">${t('exResults')} <span id="result-total"></span></button></div>`;
}
function capacity(l) {
  const rooms=l.bedrooms===1?'exOneRoom':l.bedrooms===2?'exTwoRooms':'dbBed';
  const guests=l.guests===2?'exTwoGuests':'exGuests';
  const label=(amount,key)=>state.lang==='ar' && amount<=2?t(key):bdi(amount)+' '+t(key);
  return `${icon('bed',17)}<span>${label(l.bedrooms,rooms)}</span><span>·</span>${icon('users',17)}<span>${label(l.guests,guests)}</span>`;
}
function listingCard(l) {
  return `<a class="ex-card" data-home="${l.id}" href="#listing-${l.id}">
    <figure data-photo="${l.images[0]}">${badge()}</figure>
    <div class="ex-info">
      <div class="ex-place">${icon('pin',15)}${loc(areaOf(l).name)} · ${t(l.type)}</div>
      <h3>${loc(l.name)}</h3>
      <div class="ex-facts">${capacity(l)}</div>
      <div class="ex-price"><strong>${money(quote(l))}</strong> <span>${period()}</span></div>
    </div>
  </a>`;
}
function initial(route) {
  region=route.split('-')[1]||'syria';
  if(state.fromExplore!==route){
    state.camera=null;state.sheet='half';state.listScroll=0;state.selectedHome='';
  }
  state.fromExplore=route;
}
export function render(route) {
  initial(route);
  const f=state.filters=readFilters(state.filters);
  const active=Object.keys(defaults).filter(k=>defaults[k]!==f[k]).length;
  return `<div class="explore" data-sheet="${state.sheet || 'half'}">
    <div class="ex-toolbar">
      <div class="ex-region">${icon('map',21)}<select aria-label="${t('exRegion')}">${Object.entries(regions).map(([key,name])=>`<option value="${key}" ${region===key?'selected':''}>${t(name)}</option>`).join('')}
        ${Object.keys(regions).slice(1).map(key=>`<optgroup label="${t(regions[key])}">${data.neighbourhoods.filter(a=>a.region===key).map(a=>`<option value="@${a.id}">${loc(a.name)}</option>`).join('')}</optgroup>`).join('')}</select>${icon('down',16)}</div>
      <div class="ex-instruction">${t('mapHint')}</div>
      <div class="choices ex-stays">${choices('stay',stays,f.stay)}</div>
      <button class="btn secondary ex-filter">${icon('filter',19)}${t('exFilters')}${active?bdi(active):''}</button>
    </div>
    <div class="ex-split">
      <div class="ex-map">${mapMarkup()}</div>
      <section class="ex-results">
        <div class="ex-handle">
          <button aria-label="${t('exSheet')}" class="ex-drag"><i></i></button>
          <div class="ex-heading">
            <h1>${t('exHomes')} <small aria-live="polite"></small></h1>
            <span>${icon('solar',15)}${t('power')}</span>
            <button class="ex-toggle"></button>
          </div>
        </div>
        <p class="sample">${t('mapShort')}</p>
        <div class="ex-list"></div>
      </section>
    </div>
    <dialog class="filters" aria-labelledby="filter-title"><form></form></dialog>
  </div>`;
}
function attachSheet(app,close) {
  const view=app.querySelector('.explore'),split=app.querySelector('.ex-split');
  const sheet=app.querySelector('.ex-results'), handle=app.querySelector('.ex-handle');
  const toggle=app.querySelector('.ex-toggle'),drag=app.querySelector('.ex-drag');
  const mobile=matchMedia('(max-width:767px)');
  function stops() {
    const h=split.clientHeight;
    return {peek:h-110,half:Math.max(200,Math.round(h*.55)),full:0};
  }
  function snap(name) {
    state.sheet=view.dataset.sheet=name;
    sheet.style.removeProperty('top');
    sheet.classList.remove('dragging');
    toggle.innerHTML=name==='full'?icon('map',16)+t('exMap'):t('exList')+icon('chevron',14);
    if(name==='full')close();
  }
  snap(view.dataset.sheet);
  toggle.onclick=()=>snap(state.sheet==='full'?'half':'full');
  let startY,top,moved=false;
  drag.onclick=()=>{if(!moved)snap(({half:'full',full:'peek',peek:'half'})[state.sheet]);moved=false};
  handle.onpointerdown=e=>{
    if(!mobile.matches||!drag.offsetHeight||e.target.closest('.ex-toggle,.ex-clear'))return;
    moved=false;
    startY=e.clientY;top=sheet.offsetTop;
    e.target.setPointerCapture(e.pointerId);
  };
  handle.onpointermove=e=>{
    if(startY===undefined)return;
    const delta=e.clientY-startY;
    if(!moved&&Math.abs(delta)<5)return;
    moved=true;
    handle.setPointerCapture(e.pointerId);
    close();sheet.classList.add('dragging');
    sheet.style.top=Math.max(0,Math.min(stops().peek,top+delta))+'px';
  };
  handle.onpointerup=handle.onpointercancel=()=>{
    if(startY===undefined)return;
    startY=undefined;
    if(moved) {
      const where=sheet.offsetTop,points=stops();
      snap(Object.keys(points).sort((a,b)=>Math.abs(points[a]-where)-Math.abs(points[b]-where))[0]);
      setTimeout(()=>{moved=false},0);
    }
  };
  return snap;
}
export function bind(app) {
  let map;
  const dialog=app.querySelector('.filters'),form=dialog.querySelector('form');
  const update=()=>{
    counterKeys.forEach(k=>{
      form.querySelector('#ex-'+k).innerHTML=draft[k]?bdi(draft[k]+'+'):t('exAny');
      form.querySelectorAll('[data-for="'+k+'"]').forEach(b=>b.disabled=+b.dataset.step<0?!draft[k]:draft[k]>=(k==='guests'?10:5));
    });
    form.querySelector('#result-total').innerHTML=bdi('('+map.count(matching(draft))+')');
    form.elements.max.min=draft.min;
  };
  app.querySelector('.ex-filter').onclick=()=>{
    draft={...state.filters};form.innerHTML=dialogBody();update();dialog.showModal();
  };
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  form.oninput=e=>{draft[e.target.name]=Number(e.target.value);update()};
  form.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn.type==='submit') {
      e.preventDefault();
      if (form.reportValidity()) applyFilters();
      return;
    }
    if(btn.hasAttribute('data-dismiss'))dialog.close();
    if(btn.hasAttribute('data-reset')) {draft={...defaults};form.innerHTML=dialogBody()}
    if(btn.dataset.choice) {
      draft[btn.dataset.choice]=btn.value;
      btn.parentNode.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===btn));
    }
    if(btn.dataset.for)draft[btn.dataset.for]+=Number(btn.dataset.step);
    update();
  };
  function applyFilters() {
    state.filters=draft;state.selectedHome='';state.listScroll=0;dialog.close();refresh();
  }
  form.onsubmit=e=>{e.preventDefault();applyFilters()};
  form.onkeydown=e=>{
    if(e.key==='Enter'&&e.target.type==='number'){
      e.preventDefault();
      if(form.reportValidity())applyFilters();
    }
  };
  const select=app.querySelector('.ex-region select');
  if(state.camera&&state.mapFit?.startsWith('@'))select.value=state.mapFit;
  function preset(){
    const sheet=state.sheet;
    initial(state.route);state.sheet=sheet;
    select.value=region;
    map.preset(region);
  }
  window.addEventListener('map-preset',preset);
  select.onchange=()=>{
    if(select.value.startsWith('@')){
      map.preset(select.value);return;
    }
    const route=select.value==='syria'?'explore':'explore-'+select.value;
    if(state.route===route)preset();else location.hash=route;
  };
  app.querySelector('.ex-stays').onclick=e=>{
    const stay=e.target.closest('button')?.value;
    if(stay){state.filters.stay=stay;refresh()}
  };
  const list=app.querySelector('.ex-list');
  const count=app.querySelector('.ex-heading small');
  const filtered=matching(state.filters);
  const cards=new Map();
  let previous,restore=state.listScroll;
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting||!entry.target.isConnected||entry.target.querySelector('img'))continue;
      const figure=entry.target;
      observer.unobserve(figure);
      figure.insertAdjacentHTML('afterbegin',img(figure.dataset.photo,figure.parentElement.querySelector('h3').textContent,false));
    }
  },{root:list,rootMargin:'115px 0px'});
  function onView(homes){
    const ids=homes.map(l=>l.id).join();
    if(ids===previous)return;
    previous=ids;
    count.innerHTML=bdi(homes.length);
    const nodes=homes.map(l=>{
      if(!cards.has(l.id)){
        const template=document.createElement('template');
        template.innerHTML=listingCard(l);
        cards.set(l.id,template.content.firstElementChild);
      }
      const node=cards.get(l.id);
      // A detached card can miss both the error and the online event.
      if(!node.isConnected){
        const photo=node.querySelector('img');
        if(photo?.complete&&!photo.naturalWidth)photo.remove();
      }
      return node;
    });
    observer.disconnect();
    list.replaceChildren(...nodes);
    if(!nodes.length)list.innerHTML=`<div class="ex-empty">${icon('search',32)}<p>${t(filtered.length?'mapEmpty':'exNo')}</p>
       <button class="btn secondary" data-reset>${t(filtered.length?'mapReset':'exReset')}</button></div>`;
    list.scrollTop=restore||0;restore=0;
    for(const node of nodes)if(!node.querySelector('img'))observer.observe(node.querySelector('figure'));
  }
  list.onscroll=()=>{
    if(list.isConnected&&state.route.startsWith('explore'))state.listScroll=list.scrollTop;
  };
  list.onclick=e=>{
    if(e.target.closest('[data-reset]')){
      if(filtered.length){map.all();select.value='syria'}
      else {state.filters={};refresh()}
    }else if(e.target.closest('.ex-card'))state.listScroll=list.scrollTop;
  };
  list.onpointerover=list.onfocusin=e=>map.highlight(e.target.closest('[data-home]')?.dataset.home);
  list.onpointerleave=list.onfocusout=()=>map.highlight('');
  const snap=attachSheet(app,()=>map?.close());
  map=mount(app.querySelector('.mp-stage'),{list:filtered,onView,snap});
  return ()=>{
    list.onscroll=null;
    observer.disconnect();map.destroy();
    window.removeEventListener('map-preset',preset);
  };
}
