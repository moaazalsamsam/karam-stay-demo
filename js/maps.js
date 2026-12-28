import {state,data,t,icon,areaOf} from './ui.js';
import {project,scale,zoomAt} from './projection.js';
import {loadAtlas,bound,paint,needs,fetchLayer,palette} from './atlas.js';
import {point,layout,inView,drawPins,preview} from './markers.js';

const clamp=(v,l,r)=>Math.max(l,Math.min(v,r));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const mobile=matchMedia('(max-width:767px)');
const maxZoom=19;
const country=[project(35.61,37.33),project(42.4,32.31)];
const dir=()=>state.lang==='ar'?'rtl':'ltr';
export function mapMarkup(mini=false){
  return `<div class="mp-stage${mini?' mp-mini':''}" dir="ltr" ${mini?'role="img" aria-label="'+t('ldAreaMap')+'"':'tabindex="0" role="region" aria-label="'+t('mapAccess')+'"'}>
    <canvas aria-hidden="true"></canvas>
    ${mini?'':`<div class="mp-pins" dir="${dir()}"></div>
      <div class="mp-tools"><button data-action="in" aria-label="${t('mapIn')}">${icon('plus')}</button><button data-action="out" aria-label="${t('mapOut')}">${icon('minus')}</button></div>
      <button class="mp-reset" data-action="reset" dir="${dir()}">${icon('map',16)}${t('mapReset')}</button>
      <div class="mp-preview" dir="${dir()}" hidden></div>`}
    <div class="mp-notice" role="status" dir="${dir()}">${t('mapLoading')}</div>
    <div class="mp-source">© OpenStreetMap contributors · UNCS/OCHA · geoBoundaries</div>
  </div>`;
}
export function cameraFor(points,w,h,national=false){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const l=Math.min(...xs),r=Math.max(...xs),top=Math.min(...ys),b=Math.max(...ys);
  const W=Math.max(100,national?w*.735:w-128),H=Math.max(100,national?h*.79:h-120);
  const z=Math.min(national?8.5:17.3,18+Math.log2(Math.min(W/(r-l),H/(b-top))));
  return {x:(l+r)/2-(national?w*.038:0)/scale(z),y:(top+b)/2+(national?h*.022:11)/scale(z),z};
}

export const mountMini=(stage,home)=>{
  let widget;
  const observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){observer.disconnect();widget=mount(stage,{home})}
  },{rootMargin:'320px'});
  observer.observe(stage);
  return ()=>{observer.disconnect();widget?.destroy()};
};
export function mount(stage,{home,list,onView,snap}){
  const canvas=stage.querySelector('canvas'),pins=stage.querySelector('.mp-pins');
  const panel=stage.querySelector('.mp-preview'),notice=stage.querySelector('.mp-notice');
  const abort=new AbortController(),signal=abort.signal;
  const listen=(target,type,cb,options={})=>target.addEventListener(type,cb,{signal,...options});
  let w=stage.clientWidth,h=stage.clientHeight,atlas,frame,anim,timer,hover='',paletteNow=palette(stage);
  let settle,moving=false,layerKey='',pendingJob=0,fitName='',selected=home?'':state.selectedHome;
  let wheelPin,bootTimer,booting=false,failures=0;
  const backoff=()=>Math.min(15000,900*2**Math.min(failures++,5));
  function fit(region){
    if(region==='syria')return cameraFor(country,w,h,true);
    const homes=data.listings.filter(l=>['rif','damascus','daraa','aleppo'].includes(region)?areaOf(l).region===region:'@'+l.area===region);
    return homes.length?cameraFor(homes.map(point),w,h):cameraFor(country,w,h,true);
  }
  const route=()=>state.route.split('-')[1]||'syria';
  const reset=()=>fit('syria');
  const [x,y]=home?point(home):[];
  let camera=home?{x,y,z:15.6}:state.camera||fit(route());
  if(!home)fitName=state.camera?state.mapFit:route();
  function limit(c) {
    const min=reset();
    if(c.z<=min.z+.00001)return min;
    return bound(atlas,{...c,z:Math.min(c.z,maxZoom)},Math.min(w,h)*.22/scale(c.z));
  }
  function status(key){
    notice.hidden=!key;
    notice.textContent=key?t(key):'';
  }
  function queue() {
    if(!frame&&!signal.aborted)frame=requestAnimationFrame(draw);
  }
  function draw(){
    frame=0;
    if(!atlas||signal.aborted||w<1||h<1)return;
    const visible=home?[]:inView(camera,w,h,list);
    const {icons,blocked}=layout(visible,camera,w,h,home,wheelPin);
    if(!home){
      const chosen=selected&&icons.find(g=>g.single&&g.homes[0].id===selected);
      if(!chosen)selected='';
      state.selectedHome=selected;
      state.camera={...camera};state.mapFit=fitName;
      Object.assign(stage.dataset,camera);
      drawPins(pins,icons,selected,hover);
      preview(panel,chosen,w,h);
      onView(visible.map(p=>p.home));
    }
    const keys=needs(atlas,camera,w,h),key=keys.join();
    if(key!==layerKey&&!moving){
      layerKey=key;
      clearTimeout(timer);
      const job=++pendingJob;
      status('');
      failures=0;
      async function loadDetails(){
        if(canvas.dataset.detail==='ready'||signal.aborted||job!==pendingJob)return;
        if(!failures)status('mapLoading');
        const results=await Promise.allSettled(keys.map(fetchLayer));
        if(signal.aborted||job!==pendingJob)return;
        if(results.some(r=>r.status==='rejected')){
          status('mapFail');
          timer=setTimeout(loadDetails,backoff());
        }else status('');
        queue(); // Repaint successful packs even if an adjacent one failed.
      }
      if(keys.length)timer=setTimeout(loadDetails,80);
    }
    paint(canvas,atlas,camera,w,h,paletteNow,icons,blocked,home,moving);
    stage.dataset.ready='true';
  }
  function change(c,immediate=false){
    camera=limit(c);
    clearTimeout(settle);
    moving=!immediate;
    if(moving)settle=setTimeout(()=>{moving=false;queue()},110);
    queue();
  }
  function stop(){
    wheelPin=null;
    cancelAnimationFrame(anim);
    anim=0;
  }
  function fly(target,fit=''){
    stop();fitName=fit;selected='';
    const start=performance.now(),from=camera,to=limit(target);
    if(reduced.matches){change(to,true);return}
    const duration=Math.min(600,280+Math.abs(to.z-from.z)*42);
    function tick(now){
      const u=Math.min(1,(now-start)/duration),f=1-(1-u)**3;
      // Zooming in, converge on the anchor early. Reverse this for zooming out.
      const k=(to.z-from.z)*Math.LN2;
      const pos=Math.abs(k)<.01?f:Math.expm1(-k*f)/Math.expm1(-k);
      change({x:from.x+(to.x-from.x)*pos,y:from.y+(to.y-from.y)*pos,z:from.z+(to.z-from.z)*f});
      if(u<1)anim=requestAnimationFrame(tick);else anim=0;
    }
    anim=requestAnimationFrame(tick);
  }
  function preset(name){
    if(mobile.matches&&state.sheet==='full')snap('half');
    fly(fit(name),name);
  }
  function all(){
    stage.closest('.explore').querySelector('.ex-region select').value='syria';
    if(state.route!=='explore')location.hash='explore';
    else preset('syria');
  }
  function zoom(delta,dx=0,dy=0,smooth=false,pin=null) {
    stop();fitName='';selected='';
    // A leader line separates a displaced price from its geographic anchor.
    // Scale around the actual home and reserve its button under the pointer.
    if(delta>0&&pin){
      const item=list.find(l=>l.id===pin.dataset.ids);
      if(item){
        const [u,v]=point(item),s=scale(camera.z);
        dx=(u-camera.x)*s;dy=(v-camera.y)*s;
        const r=pin.getBoundingClientRect(),pane=stage.getBoundingClientRect();
        wheelPin={id:item.id,u:r.left+r.width/2-pane.left,v:r.top+r.height/2-pane.top};
      }
    }
    const target=zoomAt(camera,clamp(camera.z+delta,reset().z,maxZoom),dx,dy);
    if(smooth)fly(target);else change(target);
  }
  function shift(dx,dy){
    fitName='';selected='';
    const s=scale(camera.z);
    change({...camera,x:camera.x-dx/s,y:camera.y-dy/s});
  }
  function offset(e) {
    const r=stage.getBoundingClientRect();
    return [e.clientX-r.left-w/2,e.clientY-r.top-h/2];
  }
  const fingers=new Map();
  let start,previous,velocity,lastTap,drag=false,gesture,touchTime=0;
  function pair(){
    const [[a,b],[u,v]]=[...fingers.values()];
    return [(a+u)/2,(b+v)/2,Math.max(1,Math.hypot(u-a,v-b))];
  }
  function down(e){
    if(e.button!==0||e.target.closest('.mp-preview,.mp-tools,.mp-reset,.mp-notice'))return;
    stop();
    const pos=offset(e);
    fingers.set(e.pointerId,pos);
    if(fingers.size===1){
      drag=false;start=pos;velocity=[0,0];previous=performance.now();
    }else{drag=true;lastTap=null}
    if(!e.target.closest('button'))stage.focus({preventScroll:true});
    if(e.isTrusted)e.target.setPointerCapture(e.pointerId);
  }
  function move(e){
    if(!fingers.has(e.pointerId))return;
    const p=fingers.get(e.pointerId),pos=offset(e);
    if(!drag&&Math.hypot(pos[0]-start[0],pos[1]-start[1])<4)return;
    drag=true;stage.classList.add('moving');
    const before=fingers.size===2?pair():null;
    fingers.set(e.pointerId,pos);
    if(e.isTrusted&&!stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId);
    if(before){
      const [x,y,d]=pair();
      zoom(Math.log2(d/before[2]),before[0],before[1]);shift(x-before[0],y-before[1]);
      velocity=[0,0];return;
    }
    const dx=pos[0]-p[0],dy=pos[1]-p[1],now=performance.now();
    const dt=Math.max(12,now-previous);
    velocity=[dx/dt,dy/dt];previous=now;
    shift(dx,dy);
  }
  function up(e){
    if(!fingers.delete(e.pointerId)||fingers.size)return;
    stage.classList.remove('moving');
    const now=performance.now();
    if(e.type==='pointercancel')return;
    if(!drag&&e.pointerType==='touch'&&!e.target.closest('button')){
      touchTime=now;
      const [x,y]=offset(e);
      if(lastTap&&now-lastTap.time<330&&Math.hypot(x-lastTap.x,y-lastTap.y)<36){
        zoom(1.5,x,y,true);lastTap=null;
      }else lastTap={x,y,time:now};
    }
    if(!drag||reduced.matches||now-previous>75)return;
    let last=now;
    const [vx,vy]=velocity.map(n=>clamp(n,-1.7,1.7));
    function drift(time){
      const factor=Math.exp(-(time-now)/90);
      if(factor<.04)return;
      const dt=Math.min(36,time-last)*factor;last=time;
      shift(vx*dt,vy*dt);
      anim=requestAnimationFrame(drift);
    }
    anim=requestAnimationFrame(drift);
  }
  function click(e){
    if(e.target.closest('.mp-preview a'))return;
    const btn=e.target.closest('button');
    if(btn?.dataset.action==='reset')return all();
    if(btn?.dataset.action)return zoom(btn.dataset.action==='in'?1:-1,0,0,true);
    if(e.detail&&drag&&!e.target.closest('.mp-preview'))return;
    if(!btn?.dataset.ids){selected='';queue();return}
    const ids=btn.dataset.ids.split(' ');
    const members=list.filter(l=>ids.includes(l.id));
    if(btn.matches('.mp-offer')){
      const key=btn.dataset.region;
      if(state.route==='explore-'+key)preset(key);else location.hash='explore-'+key;
      return;
    }
    if(btn.matches('.mp-pin')){
      stop();selected=ids[0];fitName='';
      if(mobile.matches)snap('peek');
      queue();return;
    }
    const target=cameraFor(members.map(point),w,h);
    target.z=Math.min(maxZoom,Math.max(camera.z+.8,target.z));
    if(ids.length===1)target.z=16.5;
    fly(target);
  }
  if(!home){
    listen(stage,'wheel',e=>{
      e.preventDefault();
      const step=e.deltaY*(e.deltaMode===1?22:e.deltaMode===2?150:1);
      zoom(-clamp(step/(e.ctrlKey?50:290),-1.6,1.6),...offset(e),false,e.target.closest('.mp-pin'));
    },{passive:false});
    // Safari sends GestureEvents for trackpad pinch.
    listen(stage,'gesturestart',e=>{e.preventDefault();gesture=1});
    listen(stage,'gesturechange',e=>{
      e.preventDefault();
      if(!fingers.size&&gesture)zoom(Math.log2(e.scale/gesture),...offset(e));
      gesture=e.scale;
    });
    listen(stage,'pointerdown',down);
    listen(stage,'pointermove',move);
    listen(stage,'pointerup',up);
    listen(stage,'pointercancel',up);
    listen(stage,'click',click);
    listen(stage,'dblclick',e=>{if(!e.target.closest('button,a')&&!e.sourceCapabilities?.firesTouchEvents&&(!touchTime||performance.now()-touchTime>450))zoom(1,...offset(e),true)});
    listen(stage,'keydown',e=>{
      const arrow={ArrowLeft:[95,0],ArrowRight:[-95,0],ArrowUp:[0,95],ArrowDown:[0,-95]}[e.key];
      if(arrow){stop();shift(...arrow)}
      else if(e.key==='Home')all();
      else if(e.key==='+'||e.key==='=')zoom(1);
      else if(e.key==='-'||e.key==='−')zoom(-1);
      else if(e.key==='Escape'){selected='';stage.focus();queue()}
      else return;
      e.preventDefault();
    });
  }
  const resize=new ResizeObserver(()=>{
    wheelPin=null;w=stage.clientWidth;h=stage.clientHeight;
    if(!home&&!anim)camera=fitName?fit(fitName):limit(camera);
    queue();
  });
  resize.observe(stage);
  const colors=()=>{paletteNow=palette(stage);queue()};
  const theme=new MutationObserver(colors);
  theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  listen(matchMedia('(prefers-color-scheme:dark)'),'change',colors);
  document.fonts.ready.then(queue);
  async function boot(){
    if(booting||signal.aborted)return;
    clearTimeout(bootTimer);
    booting=true;
    try{
      atlas=await loadAtlas();
      if(!signal.aborted){failures=0;status('');queue()}
    }catch{
      if(signal.aborted)return;
      status('mapRetry');
      const retry=document.createElement('button');
      retry.textContent='إعادة المحاولة · Retry';
      retry.onclick=boot;
      notice.append(retry);
      onView?.(list);
      bootTimer=setTimeout(boot,backoff());
    }finally{booting=false}
  }
  listen(window,'online',()=>{
    if(!atlas)return boot();
    if(failures){clearTimeout(timer);layerKey='';queue()}
  });
  boot();
  return {
    destroy(){abort.abort();stop();clearTimeout(bootTimer);clearTimeout(timer);clearTimeout(settle);cancelAnimationFrame(frame);resize.disconnect();theme.disconnect()},
    preset,all,
    highlight(id){hover=id;queue()},
    close(){selected='';queue()},
    count(items){return inView(camera,w,h,items).length}
  };
}
