import {state, t, bdi, icon, sample, img, badge, data} from './ui.js';

const text = {
  draft:['مسودة قبل الإطلاق','Pre-launch draft'],
  intro:['نصوّر البيت بعد تجهيزه وقبل وصولك. هنا تجد ما نقترحه لكل إقامة، وما نفعله إن قصّرنا.','We photograph the home once it’s ready for you. Here’s the service we propose and how we’d put things right.'],
  guest:['للضيوف','For guests'],
  different:['ما يجمع البيوت وما يميّز كل بيت','What stays the same and what varies'],
  common:['في كل بيت','In every home'],
  standard:['نتّبع قائمة الفحص نفسها، ونوثّق النظافة بالصور ونحفظ خصوصيتك. وتسري إجراءات المساعدة نفسها.','We use the same checklist, document cleaning with photos, protect your privacy and follow the same steps when you need help.'],
  unique:['لكل بيت طابعه','Unique to the home'],
  specific:['يختلف توزيع الغرف والأثاث والإطلالة. راجع صفحة البيت لمعرفة تجهيزاته والأجهزة المخصّصة للبطارية. نعلن عدد الساعات بعد الاختبار.','The layout, furniture and view vary. See each listing for its amenities and the devices planned for the battery. We’ll publish the running hours after testing.'],
  booking:['العودة إلى الحجز','Back to booking'],
  listing:['العودة إلى البيت','Back to the home']
};

const guests = [
  ['message',['الرد على رسالتك','Getting a reply'],
    ['نردّ خلال ساعة من 8:00 إلى 23:00 بتوقيت دمشق. وفي الليل نخصّص رقم هاتف للطوارئ.','We reply within an hour from 8:00 to 23:00 Damascus time. An emergency phone line covers the night.'],
    ['إذا تأخّرنا، يتابع المشرف طلبك ويخبرك بموعد التحديث التالي.','If we miss the hour, a supervisor takes over and tells you when to expect an update.']],
  ['wicket',['عند الوصول','On arrival'],
    ['نبدأ معالجة أي مشكلة في الدخول أو الاستلام خلال ساعة من إبلاغنا.','We start addressing any arrival problem within an hour of your report.'],
    ['إذا مرّت 4 ساعات دون حلّ، نخيّرك بين فندق شريك واسترداد قيمة تلك الليلة.','If it’s unresolved after 4 hours, choose a partner hotel or a refund for that night.']],
  ['photo',['البيت كما في الصور','A home that matches its photos'],
    ['نعرض صورًا تعكس حالة البيت. أخبرنا بأي اختلاف خلال أول 24 ساعة من وصولك.','The photos should reflect the home you find. Report any difference within the first 24 hours of arrival.'],
    ['إذا كان الاختلاف كبيرًا وأبلغتنا خلال هذه المدة، نردّ لك المبلغ كاملًا.','For a major difference reported in that time, we refund you in full.']],
  ['check',['النظافة والتجهيز','Cleaning and preparation'],
    ['نراجع قائمة الفحص ونلتقط صورًا مؤرّخة قبل كل وصول.','Before every arrival, we complete a checklist and take dated photos.'],
    ['إذا احتاج البيت إلى تنظيف إضافي، نعيد تنظيفه في اليوم نفسه.','If the home needs another clean, we do it the same day.']],
  ['water',['الماء الساخن والكهرباء','Hot water and power'],
    ['أبلغنا بانقطاع الماء الساخن أو الكهرباء لنتابع الإصلاح.','Tell us if the hot water or power goes out so we can arrange repairs.'],
    ['إذا تجاوز الانقطاع 4 ساعات، نخصم نصف قيمة تلك الليلة.','If the outage lasts more than 4 hours, we take half off that night’s rate.']],
  ['wallet',['استرداد المبلغ','Refunds'],
    ['نبتّ في طلب الاسترداد خلال 24 ساعة ونرسل المبلغ خلال 7 أيام.','We decide on refunds within 24 hours and send the money within 7 days.'],
    ['إذا تأخّرنا، نراجع حالة الطلب ونبلغك بسبب التأخير وموعد المتابعة.','If we fall behind, we check the request, explain the delay and give you a time for the next update.']]
];

const read = pair=>pair[state.lang==='ar'?0:1].replace(/\d+(?::\d+|th)?/g,bdi);
const label = key=>read(text[key]);

function returnLink() {
  const from=state.promiseFrom;
  const listing=data.listings.some(item=>'listing-'+item.id===from);
  const valid=listing || ['booking','explore','explore-damascus','explore-rif','explore-aleppo','explore-daraa','bookings','messages','account','home'].includes(from);
  const caption=listing?label('listing'):from==='booking'?label('booking'):valid?t('back'):t('explore');
  return `<a class="promise-link return" href="#${valid?from:'explore'}">${icon('arrow')}${caption}</a>`;
}
export function render() {
  return `<article class="promise">
    <div class="wrap">
      <div class="pr-trail">${returnLink()}${sample()}</div>
      <header class="pr-intro">
        <div><span class="eyebrow">${label('draft')}</span><h1>${t('promise')}</h1><p>${label('intro')}</p></div>
        <figure class="threshold">${img('linen',t('ldAlt_linen'),false)}${badge()}</figure>
      </header>
      <section class="pr-group"><h2>${label('guest')}</h2>
        <div>${guests.map(([symbol,title,rule,remedy])=>`<section class="pr-item">
          ${icon(symbol,28)}<div><h3>${read(title)}</h3><p>${read(rule)}</p><p>${read(remedy)}</p></div>
        </section>`).join('')}</div>
      </section>
    </div>
    <section class="pr-homes"><div class="wrap">
      <h2>${label('different')}</h2>
      <div><h3>${label('common')}</h3><p>${label('standard')}</p></div>
      <div><h3>${label('unique')}</h3><p>${label('specific')}</p></div>
    </div></section>
    <div class="wrap pr-end">${returnLink()}</div>
  </article>`;
}
