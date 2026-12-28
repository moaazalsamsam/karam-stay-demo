import {copy} from './i18n.js';
export const state = {};
export const data = {};
export const t = key => copy[key]?.[state.lang === 'en' ? 1 : 0] ?? key;
export const loc = record => record?.[state.lang] ?? '';
export const bdi = value => `<bdi dir="ltr">${value}</bdi>`;
export const dollars = amount => '$' + Math.round(amount).toLocaleString('en-US');
export const money = amount => bdi(dollars(amount));
export const fmtDate = (iso, options={day:'numeric',month:'short',year:'numeric'}) =>
  `<bdi>${new Date(iso+'T12:00:00').toLocaleDateString(state.lang==='ar'?'ar-SY-u-nu-latn':'en-GB',options).replace(/\d+/g,bdi)}</bdi>`;
export const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
export const prices = n => ({nightly:n,half:n*15*.85,monthly:n*30*.65,yearly:n*30*.65*12*.8});
const units={nightly:'exPerNight',half:'exHalf',monthly:'exMonth',yearly:'exYear'};
export const period=()=>t(units[state.filters?.stay || 'nightly']);
export const quote=home=>Math.round(prices(home.price)[state.filters?.stay || 'nightly']);
export const badge = (key='concept') => `<span class="concept">${t(key)}</span>`;
export const sample = () => `<p class="sample">${t('sample')}</p>`;
export const areaOf = listing => data.neighbourhoods.find(a => a.id === listing.area);
export const img = (key, alt='', lazy=true) => `<img src="img/${key}.webp" alt="${escape(alt)}" ${lazy?'loading="lazy"':''} decoding="async">`;
export const go = route => {location.hash=route};
export const refresh = (top=false) => window.dispatchEvent(new CustomEvent('render',{detail:top}));

// The supplied brand SVG paths are inline for opaque-origin iframe support.
// Navigation and editing controls keep the existing utility strokes.
const icons = {
  arrow:'M4 12h16m-7-7 7 7-7 7',
  chevron:'m9 5 7 7-7 7',
  down:'m5 9 7 7 7-7',
  menu:'M3 6h18M3 12h18M3 18h18',
  close:'M5 5l14 14M19 5 5 19',
  plus:'M5 12h14M12 5v14',
  minus:'M5 12h14',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2a15 15 0 0 0 0 20 15 15 0 0 0 0-20Z',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5',
  filter:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  map:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Zm6-3v15m6-12v15',
  check:'M4 12A8 8 0 1 0 20 12A8 8 0 1 0 4 12M8 12L11 15L16 9',
  home:'M3 11L12 3L21 11M5 10V21H19V10M10 21V14H14V21',
  calendar:'M4 5H20V21H4ZM8 3V7M16 3V7M4 10H20M8 14H11M14 17H16',
  message:'M4 4H20V17H10L4 21ZM8 9H16M8 13H13',
  owner:'M8 7A4 4 0 1 0 16 7A4 4 0 1 0 8 7M4 21Q4 14 12 14Q20 14 20 21Z',
  guests:'M4 21Q4 14 10 14Q16 14 16 21M6 8A4 4 0 1 0 14 8A4 4 0 1 0 6 8M17 5Q22 8 17 11M18 15Q21 16 21 20',
  solar:'M4 11H20L22 19H2ZM9 11L8 19M15 11L16 19M4 15H20M9 7A3 3 0 0 1 15 7M12 2V1M6 4L5 3M18 4L19 3',
  battery:'M3 6H17Q19 6 19 8V16Q19 18 17 18H3Z M22 10V14M7 10V14M11 10V14',
  wallet:'M19 8V4L5 6Q3 6 3 9V19H21V8H4M21 12H15V16H21',
  lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
  bed:'M3 6V20M21 20V13Q21 10 18 10H12V16M3 16H21M5 10H9V14H5Z',
  wifi:'M2 8Q12 -1 22 8M5 12Q12 5 19 12M8 16Q12 12 16 16M12 20V19',
  receipt:'M5 21V3H19V21L15.5 18L12 21L8.5 18ZM9 8H15M9 12H13',
  clock:'M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M12 7V12L16 14',
  photo:'M3 7H7L9 4H15L17 7H21V20H3ZM8 13A4 4 0 1 0 16 13A4 4 0 1 0 8 13',
  floor:'M3 9V3H21V21H3V14M12 3V10M12 16V21M17 12H21M6 6H8',
  bath:'M2 12H22M4 12Q4 19 9 19H15Q20 19 20 12M7 19L6 21M17 19L18 21M5 12V6A3 3 0 0 1 11 6M9 7H13',
  water:'M12 2C10 6 5 11 5 14A7 7 0 0 0 19 14C19 11 14 6 12 2ZM9 14Q9 17 12 17',
  heat:'M5 16Q10 13 6 9Q3 6 7 3M11 16Q16 13 12 9Q9 6 13 3M17 16Q22 13 18 9Q15 6 19 3M3 21H21',
  kitchen:'M3 10H21M5 10V15Q5 19 9 19H15Q19 19 19 15V10M5 7Q12 2 19 7M12 5V3M3 14H5M19 14H21',
  linen:'M20 4H7A4 4 0 0 0 7 12H20V4ZM19 12H6A4 4 0 0 0 6 20H19ZM9 8H20M8 16H19',
  knock:'M9 3H15L14 10H10ZM9 7A7 7 0 1 0 15 7M10 20H14',
  refund:'M8 4L3 9L8 14M3 9H14Q21 9 21 15Q21 20 14 20H9',
  repair:'M14 4Q9 5 11 12L3 19L6 22L13 14Q21 16 21 8L17 11L13 7L16 3Z',
  fault:'M12 3L22 20H2ZM12 10V14M12 17V17.3',
  courtyard:'M4 20V4H20V20H16M8 20H4M8 10L10 8H14L16 10V14L14 16H10L8 14Z',
  wicket:'M2 22V5Q12 -.5 22 5V22ZM5 19V12a5 5 0 0 1 10 0V19ZM5 12Q5 8 8.4 7.3L11 10V16L5 19M18.5 12V16',
  lamp:'M7 4H17L21 14H3ZM12 14V20M7 20H17M17 14V17',
  stay:'M3 6H21V20H3ZM8 3V8M16 3V8M7 14H17L14 11M17 14L14 17',
};
const aliases = {user:'owner',users:'guests',camera:'photo',card:'wallet',file:'receipt',key:'wicket',area:'floor'};
export function icon(name,size=20) {
  const width=Math.max(size,20);
  const path=icons[aliases[name] || name];
  return `<svg class="icon i-${name}" width="${width}" height="${width}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
}
