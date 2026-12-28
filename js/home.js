import {brand} from './brand.js';
import {state, t, icon, sample, img, badge, bdi} from './ui.js';

const slides=[['arrival','heroOne'],['room','heroTwo'],['villa','heroThree']];
const features={power:'solar',verified:'check',team:'guests',abroad:'wallet'};

export function render() {
  const index=state.slide || 0;
  return `<section class="hero wrap">
    <div class="welcome">
      <div class="eyebrow">${t('place')}</div>
      <h1>${t('headline').replace(/([،,]|while) /g,'$1 <br>')}</h1>
      <p>${t('introduction')}</p>
      <div class="doors">
        <a class="btn" href="#explore">${t('guestDoor')}${icon('arrow')}</a>
      </div>
    </div>
    <div class="scenes">
      <div class="scene">
        <div class="threshold">
          ${slides.map(([image,label],i)=>`<figure class="hero-bg ${index===i?'shown':''}" aria-hidden="${index!==i}">${img(image,t(label),index!==i)}${badge()}</figure>`).join('')}
        </div>
        <img class="seal" src="${brand.tile}" alt="">
      </div>
      <div class="hero-bottom">
        <span aria-live="polite" id="scene-label">${t(slides[index][1])}</span>
        <div class="slider-buttons">
          <button class="circle prev" aria-label="${t('previous')}">${icon('chevron')}</button>
          <div class="slide-count" dir="ltr"><span>${bdi('0'+(index+1))}</span> / ${bdi('03')}</div>
          <button class="circle next" aria-label="${t('next')}">${icon('chevron')}</button>
        </div>
      </div>
    </div>
  </section>
  <section class="trust"><div class="wrap">
    ${Object.entries(features).map(([key,symbol])=>`<div>${icon(symbol,32)}<div><h2>${t(key)}</h2><p>${t(key+'Sub')}</p></div></div>`).join('')}
  </div></section><div class="woven">${sample()}</div>`;
}
export function bind(app) {
  function move(n) {
    state.slide=((state.slide || 0)+slides.length+n)%slides.length;
    app.querySelectorAll('.hero-bg').forEach((el,i)=>{
      el.classList.toggle('shown',i===state.slide);
      el.setAttribute('aria-hidden',i!==state.slide);
      if (i===state.slide) app.querySelector('#scene-label').textContent=el.firstElementChild.alt;
    });
    app.querySelector('.slide-count span').innerHTML=bdi('0'+(state.slide+1));
  }
  app.querySelector('.prev').onclick=()=>move(-1);
  app.querySelector('.next').onclick=()=>move(1);
}
