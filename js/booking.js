import {
  state, data, t, loc, icon, img, badge, sample, bdi, fmtDate,
  areaOf, money, prices, refresh
} from './ui.js';

const stages = ['bkDates', 'bkGuests', 'bkExtras', 'bkSummary', 'bkPayment'];
const periods = ['nightly', 'half', 'monthly', 'yearly'];
const methods = {card:'bkCard', sham:'bkSham', cash:'bkCash'};
const services = {
  cleaning:['bkCleaning', 'bkPerDay'],
  breakfast:['bkBreakfast', 'bkPerGuest'],
  pickup:['bkPickup', 'bkPerRide']
};
const findHome = id => data.listings.find(home => home.id === id) || data.listings[0];
const day = 86400000;
const iso = date => date.toISOString().slice(0,10);
const datePlus = (date, nights) => iso(new Date(Date.parse(date) + day * nights));
const nights = b => b.end ? (Date.parse(b.end) - Date.parse(b.start)) / day : 0;
const earliest = () => [data.bookings.opens, iso(new Date())].sort()[1];
const stepPage = step => {state.booking.step = step; refresh(true)};

// Arithmetic is in UTC to keep the number of nights independent of clock changes.
function packageEnd(start, stay) {
  if (!start || stay === 'nightly') return '';
  if (stay === 'half') return datePlus(start, 15);
  if (stay === 'monthly') return datePlus(start, 30);
  const end = new Date(start);
  end.setUTCFullYear(end.getUTCFullYear() + 1);
  if (end.getUTCDate() !== Number(start.slice(-2))) end.setUTCDate(0);
  return iso(end);
}

function initialise() {
  const b = state.booking;
  const home = findHome(b.id || 'malki-01');
  b.id = home.id;
  b.step ??= 0;
  if (!periods.includes(b.stay)) b.stay = 'nightly';
  b.guests = Math.min(home.guests, Math.max(1, Number(b.guests || state.filters?.guests) || 1));
  b.extras ??= [];
  b.method ??= 'card';
  b.month ??= (b.start || earliest()).slice(0,7);
  if (!b.end || b.end <= b.start) b.step = 0;
  return b;
}

function quote(b) {
  const fees = data.bookings.fees;
  const rate = prices(findHome(b.id).price)[b.stay];
  const accommodation = Math.round(rate * (b.stay === 'nightly' ? nights(b) : 1));
  const amounts = {
    cleaning: fees.cleaning * nights(b),
    breakfast: fees.breakfast * nights(b) * b.guests,
    pickup: fees.pickup
  };
  const total = b.extras.reduce((sum, key) => sum + amounts[key], accommodation);
  return {accommodation, amounts, total};
}

function calendar(b) {
  const first = b.month + '-01';
  const date = new Date(first);
  const offset = date.getUTCDay();
  const count = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth()+1, 0)).getUTCDate();
  const min = earliest();
  const now = b.start && !b.end ? 'bkSelectEnd' : 'bkSelectStart';
  const days = Array.from({length:count}, (_, i) => {
    const key = datePlus(first,i);
    const edge = key === b.start || key === b.end;
    const inner = key > b.start && key < b.end;
    const label = key === b.start ? 'bkArrival' : key === b.end ? 'bkDeparture' : '';
    return `<button type="button" data-day="${key}" aria-pressed="${edge || inner}"
      ${key < min ? 'disabled' : ''} class="${edge ? 'bk-edge' : inner ? 'bk-mid' : ''}">
      <span class="bk-hidden">${label ? t(label) : ''} ${fmtDate(key,{month:'long',year:'numeric'})}</span>
      ${bdi(i+1)}</button>`;
  }).join('');
  return `<div class="bk-select">
      <label for="bk-stay">${t('bkPeriod')}</label>
      <span class="select-control"><select id="bk-stay">${periods.map(k=>`<option value="${k}" ${b.stay===k?'selected':''}>${t(k)}</option>`).join('')}</select>${icon('down')}</span>
    </div>
    <div class="bk-calendar">
      <div class="bk-row">
        <button class="circle bk-reverse" data-month="-1" aria-label="${t('previous')}" ${first<=min?'disabled':''}>${icon('chevron',18)}</button>
        <strong>${fmtDate(first,{month:'long',year:'numeric'})}</strong>
        <button class="circle" data-month="1" aria-label="${t('next')}">${icon('chevron',18)}</button>
      </div>
      <div class="bk-grid">
        ${Array.from({length:7}, (_,i) =>
          `<span>${fmtDate(datePlus(first,i-offset), {weekday:state.lang==='ar'?'narrow':'short'})}</span>`
        ).join('')}
        ${'<i></i>'.repeat(offset)}${days}
      </div>
    </div>
    <div class="bk-row bk-pick">
      <span aria-live="polite">${b.start ? fmtDate(b.start,{day:'numeric',month:'short'}) + icon('arrow',16) : ''}
        ${b.end ? fmtDate(b.end) : t(now)}
      </span>
      ${b.start ? `<button data-clear>${t('bkReset')}</button>` : ''}
    </div>`;
}

function guestCount(b) {
  const max = findHome(b.id).guests;
  return `<div class="bk-row bk-counter">
    <div><strong>${t('guests')}</strong><p>${t('bkLimit')} · ${bdi(max)}</p></div>
    <div class="bk-row">
      <button class="circle" data-count="-1" aria-label="${t('bkSubtract')}" ${b.guests<=1?'disabled':''}>${icon('minus')}</button>
      <output>${bdi(b.guests)}</output>
      <button class="circle" data-count="1" aria-label="${t('bkAdd')}" ${b.guests>=max?'disabled':''}>${icon('plus')}</button>
    </div>
  </div>`;
}

function extras(b) {
  return `<p>${t('bkOptional')}</p>${Object.entries(services).map(([key,[name,unit]])=>
    `<label class="bk-row bk-choice">
      <span>${t(name)}<small>${money(data.bookings.fees[key])} ${t(unit)}</small></span>
      <input type="checkbox" name="extras" value="${key}" ${b.extras.includes(key)?'checked':''}>
    </label>`).join('')}`;
}

function payment(b) {
  return `<p class="bk-notice">${icon('lock')} ${t('bkDemo')}</p>
    ${Object.entries(methods).map(([key,name])=>
      `<label class="bk-row bk-choice">
        <span>${t(name)}</span>
        <input type="radio" name="method" value="${key}" ${b.method===key?'checked':''}>
      </label>`
    ).join('')}`;
}

const item = (name, value) => `<div class="bk-row"><span>${name}</span><strong>${value}</strong></div>`;
const edit = step => `<button data-edit="${step}" class="bk-edit">${t('bkChange')}</button>`;

function summary(b) {
  const {accommodation, amounts} = quote(b);
  const home = findHome(b.id);
  const rate = b.stay === 'nightly'
    ? bdi(nights(b))+' × '+money(home.price)
    : t(b.stay);
  return `<div class="bk-review">
    <div class="bk-row">
      <div>${t('bkArrival')}<p>${fmtDate(b.start)} · ${bdi(data.bookings.arrivalTime)}</p></div>
      ${edit(0)}
    </div>
    <div>${t('bkDeparture')}<p>${fmtDate(b.end)} · ${bdi(data.bookings.departureTime)}</p></div>
    <div class="bk-row"><div>${t('guests')} · ${bdi(b.guests)}</div>${edit(1)}</div>
    <div class="bk-separator"></div>
    ${item(t('bkLodging')+' · '+rate,money(accommodation))}
    <div class="bk-row">${t('bkServices')} ${b.extras.length ? '' : money(0)} ${edit(2)}</div>
    ${b.extras.map(k=>item(t(services[k][0]),money(amounts[k]))).join('')}
    <a href="#promise" class="promise-link">${t('promise')}${icon('arrow')}</a>
  </div>`;
}

function photo(home) {
  return `<figure>${img(home.images[0],loc(home.name),false)}${badge()}</figure>`;
}

function itinerary(b) {
  const home = findHome(b.id);
  return `<aside class="bk-aside">
    <a href="#listing-${b.id}">${photo(home)}
      <div class="bk-place">${icon('pin',16)}${loc(areaOf(home).name)}</div>
      <h2>${loc(home.name)}</h2>
    </a>
    <div class="bk-aside-details">
      ${b.end ? item(t('bkArrival'),fmtDate(b.start)) + item(t('bkDeparture'),fmtDate(b.end)) : ''}
      ${item(t('guests'),bdi(b.guests))}
      ${item(t(b.stay),money(prices(home.price)[b.stay]))}
    </div>
  </aside>`;
}

function footer(b) {
  const home = findHome(b.id);
  const label = b.step === 4 ? 'bkFinish' : 'next';
  return `<div class="bk-footer">
    <div aria-live="polite">
      <small>${b.end?t('bkTotal'):t(b.stay)}</small>
      <strong>${money(b.end ? quote(b).total : prices(home.price)[b.stay])}</strong>
    </div>
    <button class="btn" data-next ${b.end?'':'disabled'}>${t(label)}${icon(b.step === 4?'check':'arrow',18)}</button>
  </div>`;
}

function booking() {
  const b = initialise();
  if (b.step === 5) return confirmation(b);
  const stage = [calendar, guestCount, extras, summary, payment][b.step];
  return `<section class="wrap bk-page">
    <div class="bk-layout">
      <div class="bk-main">
        <div class="bk-row bk-head">
          ${b.step ? `<button data-edit="${b.step-1}">${icon('arrow',18)}${t('back')}</button>` :
            `<a href="#listing-${b.id}">${icon('arrow',18)}${t('listing')}</a>`}
          <div class="bk-row">${t('booking')} ${bdi((b.step+1)+' / '+stages.length)}</div>
        </div>
        <div class="bk-progress" aria-hidden="true">
          ${stages.map((_,i)=>`<i class="${i<=b.step?'bk-done':''}"></i>`).join('')}
        </div>
        <div class="bk-stage">
          <h1>${t(stages[b.step])}</h1>
          ${stage(b)}
        </div>
        ${footer(b)}
      </div>
      ${itinerary(b)}
    </div>
    ${sample()}
  </section>`;
}

function reservationCard(b) {
  const home = findHome(b.id);
  return `<article class="bk-reservation">
    <a href="#listing-${b.id}">${photo(home)}<h2>${loc(home.name)} ${icon('chevron',18)}</h2></a>
    <div class="bk-details">
      ${item(t('bkReference'),bdi(b.ref))}
      ${item(t('bkArrival'),fmtDate(b.start))}
      ${item(t('bkDeparture'),fmtDate(b.end))}
      ${item(t('guests'),bdi(b.guests))}
      ${item(t('bkMethod'),t(methods[b.method]))}
      ${item(t('bkTotal'),money(quote(b).total))}
    </div>
  </article>`;
}

function confirmation(b) {
  return `<section class="wrap bk-page bk-compact bk-success">
    <div class="bk-stamp">${icon('check',32)}</div>
    <h1>${t('bkConfirmed')}</h1>
    <p>${t('bkNoCharge')}</p>
    ${reservationCard(b)}
    <div class="bk-actions">
      <a class="btn" href="#bookings">${t('bookings')} ${icon('arrow',18)}</a>
      <a class="btn secondary" href="#explore">${t('explore')}</a>
    </div>
    ${sample()}
  </section>`;
}

function bookings() {
  const entries = [...(state.reservations || []), ...data.bookings.history];
  return `<p class="eyebrow">${icon('calendar',17)}${t('bkUpcoming')}</p>
    ${entries.map(reservationCard).join('')}
    <div class="bk-actions"><a class="btn" href="#explore">${t('explore')}${icon('arrow',18)}</a></div>`;
}

function messages() {
  return `<div class="bk-thread">
    <div class="bk-contact">
      <div class="bk-stamp">${icon('message',24)}</div>
      <div><strong>${t('host')}</strong><p>${t('bkThread')} · ${bdi(data.bookings.history[0].ref)}</p></div>
    </div>
    <div class="bk-thread-date">${fmtDate(data.messages[0].date)}</div>
    ${data.messages.map(m=>
      `<div class="bk-bubble ${m.from==='guest'?'bk-mine':''}">
        <span class="bk-hidden">${m.from==='guest'?loc(data.bookings.profile.name):t('host')}</span>
        ${loc(m.text)}
        <small>${bdi(m.time)}</small>
      </div>`
    ).join('')}
  </div>`;
}

function account() {
  const profile = data.bookings.profile;
  return `<div class="bk-contact">
      <div class="bk-stamp">${icon('user',24)}</div>
      <div><strong>${loc(profile.name)}</strong><p>${t('bkProfile')} · ${bdi(profile.id)}</p></div>
    </div>
    ${[['bookings','calendar'],['messages','message'],['explore','search']].map(([key,name])=>
      `<a class="bk-row bk-link" href="#${key}">
        <span>${icon(name)}${t(key)}</span>${icon('chevron',18)}
      </a>`
    ).join('')}`;
}

export function render(route) {
  const tabs = {bookings,messages,account};
  if (!tabs[route]) return booking();
  return `<section class="wrap bk-page bk-compact">
    <h1>${t(route)}</h1>
    ${tabs[route]()}
    <nav class="bk-tabs">${Object.keys(tabs).map(k=>
      `<a href="#${k}" ${k===route?'aria-current="page"':''}>${t(k)}</a>`
    ).join('')}</nav>
    ${sample()}
  </section>`;
}

// Keep keyboard focus and scroll position during edits. Step transitions
// use the main router so the next heading is visible even on small screens.
export function bind(app) {
  const page = app.querySelector('.bk-layout');
  if (!page) return;
  const b = state.booking;

  function update(focus) {
    const previousTop = window.scrollY;
    app.innerHTML = booking();
    app.querySelector(focus)?.focus({preventScroll:true});
    window.scrollTo(0,previousTop);
  }

  function click(event) {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const {day:selected, month, clear, count, next, edit} = button.dataset;
    if (selected) {
      if (b.stay !== 'nightly' || !b.start || b.end || selected<=b.start) {
        b.start = selected;
        b.end = packageEnd(b.start,b.stay);
      } else {
        b.end = selected;
      }
      update(`[data-day="${selected}"]`);
    } else if (month) {
      const date = new Date(b.month+'-01');
      date.setUTCMonth(date.getUTCMonth()+Number(month));
      b.month = iso(date).slice(0,7);
      update(`[data-month="${month}"]:not(:disabled),[data-month="1"]`);
    } else if (clear !== undefined) {
      b.start = b.end = '';
      update('[data-day]:not(:disabled)');
    } else if (count) {
      b.guests += Number(count);
      update(`[data-count="${count}"]`);
    } else if (edit !== undefined) {
      stepPage(Number(edit));
    } else if (next !== undefined && b.end && b.step<5) {
      if (b.step === 4) {
        state.reservations ??= [];
        const ref = data.bookings.history[0].ref;
        const number = Number(ref.split('-')[1]) + state.reservations.length + 1;
        b.ref = ref.split('-')[0] + '-' + number;
        state.reservations.unshift({...b,extras:[...b.extras]});
      }
      stepPage(b.step+1);
    }
  }

  function change(event) {
    const input = event.target;
    if (input.id==='bk-stay') {
      b.stay = input.value;
      b.end = packageEnd(b.start,b.stay);
      update('#bk-stay');
    } else if (input.name==='extras') {
      b.extras = [...app.querySelectorAll('[name=extras]:checked')].map(el=>el.value);
      app.querySelector('.bk-footer').outerHTML = footer(b);
    } else if (input.name==='method') {
      b.method = input.value;
    }
  }

  app.addEventListener('click',click);
  app.addEventListener('change',change);
  return () => {
    app.removeEventListener('click',click);
    app.removeEventListener('change',change);
  };
}
