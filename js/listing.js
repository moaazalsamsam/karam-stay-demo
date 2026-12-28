import { state, data, t, loc, icon, areaOf, prices, money, sample, img, badge, bdi, escape, go } from './ui.js';
import { brand } from './brand.js';
import { mountMini, mapMarkup } from './maps.js';

function photoAlt(home, i) {
  return `${loc(home.name)} · ${t('ldAlt_'+home.images[i])}`;
}

function gallery(home) {
  const count = home.images.length;
  return `<section class="ld-gallery" aria-label="${t('ldGallery')}">
    <div class="ld-primary">
      <div class="ld-reel" tabindex="0" role="group" aria-label="${t('ldGallery')}">
        ${home.images.map((file,i)=>`<figure>
          ${img(file,photoAlt(home,i),i!==0)}${badge()}
        </figure>`).join('')}
      </div>
      ${count>1?`<button type="button" class="circle ld-prev" aria-label="${t('previous')}">${icon('chevron')}</button>
        <button type="button" class="circle ld-next" aria-label="${t('next')}">${icon('chevron')}</button>
        <span class="ld-counter" aria-live="polite">${bdi('1 / '+count)}</span>`:''}
    </div>
    ${count>=3?`<div class="ld-side">
      ${[1,2].map(i=>`<button type="button" data-offset="${i}" aria-label="${t('ldPhoto')} ${i+1}">
        ${img(home.images[i],photoAlt(home,i))}${badge()}
      </button>`).join('')}
    </div>`:''}
  </section>`;
}

function facts(home) {
  return `<dl class="ld-facts">${[
    ['users','guests',bdi(home.guests)], ['bed','bedrooms',bdi(home.bedrooms)],
    ['bath','bathrooms',bdi(home.bathrooms)], ['area','ldArea',bdi(home.size)+' '+t('sqm')]
  ].map(([symbol,label,value])=>`<div><dt>${icon(symbol,22)}${t(label)}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}

function rateSummary(home,stay) {
  return `<strong>${money(prices(home.price)[stay])}</strong> <span>${t(stay)}${icon('down',15)}</span>`;
}

function bookingOptions(home) {
  const rates = prices(home.price);
  const term = state.detail?.id === home.id ? state.detail.stay : state.filters?.stay;
  const stay = Object.hasOwn(rates,term) ? term : 'nightly';
  const bookButton = `<button type="button" class="btn ld-book">${t('ldBook')}${icon('arrow',18)}</button>`;
  return `<aside class="ld-pricing">
    <fieldset class="ld-rates" aria-labelledby="ld-rates-title">
      <h2 id="ld-rates-title">${t('ldRates')}</h2>
      ${Object.entries(rates).map(([term,price])=>`<label>
        <input type="radio" name="ld-term" value="${term}" ${term===stay?'checked':''}>
        ${t(term)} <strong>${money(price)}</strong>
      </label>`).join('')}
    </fieldset>
    ${bookButton}
  </aside>
  <div class="ld-sticky">
    <button type="button" class="ld-rate-summary" title="${t('ldRates')}" aria-controls="ld-rates-title">${rateSummary(home,stay)}</button>
    ${bookButton}
  </div>`;
}

function details(home,place) {
  const {fees,arrivalTime,departureTime} = data.bookings;
  const amenities = [
    ['solar','power'], ['wifi','ldInternet'], ['lock','ldLock'],
    ['kitchen','ldKitchen'], ['heat','ldHeat'], ['water','ldWater']
  ];
  const services = [
    ['bkCleaning',fees.cleaning,'bkPerDay'],
    ['bkBreakfast',fees.breakfast,'bkPerGuest'],
    ['bkPickup',fees.pickup,'bkPerRide']
  ];
  return `<div class="ld-more">
    <section>
      <h2>${t('ldAmenities')}</h2>
      <ul class="ld-amenities">${amenities.map(([key,label])=>`<li>${icon(key,22)}${t(label)}</li>`).join('')}</ul>
      <aside class="ld-battery">
        <h3>${icon('battery',24)}${t('ldDevices')}</h3>
        <ul>${['ldLights','ldRouter','ldCharger'].map(k=>`<li>${t(k)}</li>`).join('')}</ul>
        <p><strong>${t('ldHours')}.</strong> ${t('ldTest')}</p>
      </aside>
    </section>
    <section>
      <h2>${t('bkServices')}</h2>
      <dl class="ld-services">${services.map(([label,price,unit])=>`<div>
        <dt>${t(label)}</dt><dd>${money(price)} <small>${t(unit)}</small></dd>
      </div>`).join('')}</dl>
    </section>
    <section>
      <h2>${t('ldAreaMap')}</h2><p class="ld-disclosure">${t('mapSample')}</p>
      <p class="ld-location">${icon('pin',17)}${place}</p>
      <div class="ld-map">${mapMarkup(true)}</div>
    </section>
    <section>
      <h2>${t('ldRules')}</h2>
      <div class="ld-times">${icon('clock')}<span>${t('bkArrival')} ${bdi(arrivalTime)}</span><span>${t('bkDeparture')} ${bdi(departureTime)}</span></div>
      <p>${t('ldQuiet')}</p>
    </section>
    <section class="ld-host">
      <span>${brand.logo}</span>
      <div><h2>${t('host')}</h2><p>${t('ldWelcome')}</p>
        <a class="promise-link" href="#promise">${t('promise')}${icon('arrow')}</a></div>
    </section>
  </div>`;
}

export async function render(route) {
  const home = data.listings.find(item=>item.id===route.slice('listing-'.length));
  const back = ['explore-damascus','explore-rif','explore-aleppo','explore-daraa'].includes(state.fromExplore) ? state.fromExplore : 'explore';
  const trail = `<div class="ld-trail">
    <a href="#${back}"><span>${icon('arrow',18)}</span>${t('back')}</a>${sample()}
  </div>`;
  if(!home) return `<section class="wrap">${trail}<h1>${t('ldMissing')}</h1></section>`;
  const area = areaOf(home);
  const place = loc(area.name)+' · '+t('mp'+area.region[0].toUpperCase()+area.region.slice(1));
  return `<article class="wrap ld-home" data-listing="${escape(home.id)}">
    ${trail}
    ${gallery(home)}
    <div class="ld-body">
      <div class="ld-overview">
        <p class="eyebrow">${icon('pin',17)}${place} · ${t(home.type)}</p>
        <h1>${loc(home.name)}</h1>
        ${facts(home)}
        <p class="ld-description">${loc(home.description)}</p>
      </div>
      ${bookingOptions(home)}
      ${details(home,place)}
    </div>
  </article>`;
}

function bindGallery(page,home) {
  const reel = page.querySelector('.ld-reel');
  const counter = page.querySelector('.ld-counter bdi');
  const previews = page.querySelectorAll('.ld-side button');
  const total = home.images.length;
  if (total<2) return;
  const direction = state.lang==='ar' ? -1 : 1;
  let current = 0;
  function slide(delta) {
    const target = (current+delta+total)%total;
    reel.scrollTo({left:direction * target * reel.clientWidth});
  }
  page.querySelector('.ld-next').onclick = ()=>slide(1);
  page.querySelector('.ld-prev').onclick = ()=>slide(-1);
  previews.forEach(button=>button.onclick=()=>slide(Number(button.dataset.offset)));
  reel.addEventListener('scroll',()=>{
    const slideIndex = Math.round(Math.abs(reel.scrollLeft)/reel.clientWidth);
    if (slideIndex===current || slideIndex>=total) return;
    current = slideIndex;
    counter.textContent = (current+1)+' / '+total;
    previews.forEach(button=>{
      const next = (current+Number(button.dataset.offset))%total;
      const image = button.querySelector('img');
      image.src = 'img/'+home.images[next]+'.webp';
      image.alt = photoAlt(home,next);
      button.setAttribute('aria-label',t('ldPhoto')+' '+(next+1));
    });
  },{passive:true});
}

export function bind(app) {
  const page = app.querySelector('.ld-home');
  if (!page) return;
  const home = data.listings.find(item=>item.id===page.dataset.listing);
  bindGallery(page,home);
  const dispose=mountMini(page.querySelector('.mp-stage'),home);
  const rates = page.querySelector('.ld-rates');
  const summary = page.querySelector('.ld-rate-summary');
  const selection = ()=>rates.querySelector('input:checked');
  rates.onchange = ()=>{
    state.detail = {id:home.id,stay:selection().value};
    summary.innerHTML=rateSummary(home,selection().value);
  };
  summary.onclick = ()=>{
    rates.scrollIntoView({block:'center'});
    selection().focus({preventScroll:true});
  };
  page.querySelectorAll('.ld-book').forEach(button=>button.onclick=()=>{
    state.booking = {id:home.id,step:0,stay:selection().value};
    go('booking');
  });
  return ()=>{
    dispose();
    if (state.route.startsWith('explore')) delete state.detail;
  };
}
