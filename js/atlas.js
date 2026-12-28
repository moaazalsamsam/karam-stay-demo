import {project,unproject,scale,readPack} from './projection.js';
import {state,t,data} from './ui.js';

// Selected OSM node positions and way centres. IDs retained for the next extract.
const landmarks=[
  [37.1569715,36.2071629,'ساحة الحطب','Al Hatab Square','w173161420'],
  [37.1552464,36.2070925,'ساحة المطران فرحات','Farhat Square','w173161482'],
  [36.3408838,33.4443604,'مقام السيدة زينب','Sayyida Zaynab Shrine','n12989783743'],
  [37.1569583,36.1992730,'الجامع الأموي الكبير بحلب','Great Mosque of Aleppo','r71855'],
  [36.5123674,33.4065874,'مطار دمشق الدولي','Damascus International Airport','w155204200'],
  [36.3750416,33.6995697,'دير سيدة صيدنايا','Our Lady of Saidnaya Monastery','w374475187'],
  [36.1080621,32.62498,'محطة قطار درعا','Daraa Train Station','n1075264598'],
  [36.306687,33.511572,'الجامع الأموي','Umayyad Mosque','w315255977'],
  [36.302224,33.511855,'قلعة دمشق','Damascus Citadel','w166612328'],
  [36.306986,33.510198,'قصر العظم','Azm Palace','w102768609'],
  [36.298085,33.512630,'ساحة المرجة','Marjeh Square','n10160504977'],
  [36.318011,33.509042,'باب شرقي','Bab Sharqi','w1014268880'],
  [36.315202,33.513715,'باب توما','Bab Touma','w999242810'],
  [36.214406,33.549333,'ساحة الأمل','Al Amal Square','n1825642362'],
  [36.224835,33.423493,'ساحة الأزروني','Azrouni Square','n5167930924'],
  [37.162315,36.199399,'قلعة حلب','Aleppo Citadel','w172282698'],
  [37.152718,36.204040,'باب الفرج','Bab al-Faraj','w43139016'],
  [37.147507,36.206741,'ساحة سعد الله الجابري','Saadallah al-Jabri Square','w43189553'],
  [37.147187,36.209949,'الحديقة العامة','Public Garden','w34131496'],
  [36.108659,32.640234,'ساحة البانوراما','Panorama Square','n1075366593'],
  [36.100930,32.612340,'الجامع العمري','Omari Mosque','n1080136521'],
  [36.481719,32.517662,'المسرح الروماني','Roman Theatre','w1082902807'],
  [36.484911,32.520473,'الكنيسة البيزنطية','Byzantine Church','n600245461']
];
// Only four external names. Each candidate sits across the UN outline.
const neighbours=[
  ['لبنان','Lebanon',[[35.71,33.84],[35.85,34.19],[35.45,33.39]]],
  ['الأردن','Jordan',[[37.72,32.12],[36.62,31.86],[37.52,31.72],[37.17,31.46],[37.85,31.94],[38.64,32.51],[37.32,32.28],[36.45,32.18],[36.2,32.44],[36.05,32.51]]],
  ['العراق','Iraq',[[41.66,34.45],[41.45,35.42],[40.7,33.62]]],
  ['تركيا','Türkiye',[[38.48,37.37],[37.67,37.6],[36.5,37.21],[38.5,37.76]]]
];
function backdrop(rows){
  const path=new Path2D();
  for(const points of rows){
    path.moveTo(...project(...points[0]));
    for(let i=1;i<points.length;i++)path.lineTo(...project(...points[i]));
  }
  return path;
}
const overlaps=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
function polygon(points) {
  const shape=new Path2D();
  for(const p of points)shape.lineTo(...p);
  shape.closePath();
  return shape;
}
function decode(rows,delta=true) {
  // Contiguous runs in the file share a kind and a spatial sorting key.
  // Skip whole runs (then features) outside the viewport.
  const chunks=[];
  let run;
  for(const row of rows) {
    let l=row[3],r=l,u=row[4],d=u;
    for(let i=5;i<row.length;i+=2){
      if(delta){row[i]+=row[i-2];row[i+1]+=row[i-1]}
      l=Math.min(l,row[i]);r=Math.max(r,row[i]);
      u=Math.min(u,row[i+1]);d=Math.max(d,row[i+1]);
    }
    if(!run||run.rows.length===64||run.kind!==row[0]){
      run={kind:row[0],bounds:[l,u,r,d],rows:[]};chunks.push(run);
    }
    const b=run.bounds;
    b[0]=Math.min(l,b[0]);b[1]=Math.min(u,b[1]);b[2]=Math.max(r,b[2]);b[3]=Math.max(d,b[3]);
    run.rows.push({bounds:[l,u,r,d],line:row});
  }
  return chunks;
}
let initial;
export function loadAtlas(){
  return initial??=Promise.all([readPack('atlas'),fetch('geo/syria.geojson').then(r=>r.json()),readPack('context')]).then(([a,geo,context])=>{
    const country=new Path2D(),rings=[];
    const regions=geo.features.map(({geometry:g,properties:p})=>{
      const path=new Path2D();
      for(const coords of g.type==='Polygon'?g.coordinates:g.coordinates.flat()){
        const ring=coords.map(pt=>project(...pt));
        rings.push(ring);
        path.addPath(polygon(ring));
      }
      country.addPath(path);
      return {id:p.iso,path};
    });
    const extra=landmarks.map(([lng,lat,ar,en])=>[-1,...project(lng,lat),ar,en]);
    for(const n of data.neighbourhoods) extra.push([2,...project(n.lng,n.lat),n.name.ar,n.name.en]);
    const outside=Object.fromEntries(Object.entries(context).map(([key,rows])=>[key,backdrop(rows)]));
    return {...a,places:extra.concat(a.places),regions,rings,country,outside,base:decode(a.base,false)};
  }).catch(e=>{initial=null;throw e});
}
// Keep the centre inside the union, with a small margin to explore the borders.
export function bound(a,c,pad) {
  if(!a)return c;
  let best=Infinity,point;
  for(const ring of a.rings){
    let inside=false;
    for(let i=1;i<ring.length;i++){
      const [x,y]=ring[i-1],[u,v]=ring[i];
      if((y>c.y)!==(v>c.y)&&c.x<x+(u-x)*(c.y-y)/(v-y))inside=!inside;
      const dx=u-x,dy=v-y;
      const k=Math.min(1,Math.max(0,((c.x-x)*dx+(c.y-y)*dy)/(dx*dx+dy*dy||1)));
      const px=x+k*dx,py=y+k*dy,dist=(px-c.x)**2+(py-c.y)**2;
      if(dist<best){point=[px,py];best=dist}
    }
    if(inside||best<=pad*pad)return c;
  }
  const f=pad/Math.sqrt(best);
  return {...c,x:point[0]+(c.x-point[0])*f,y:point[1]+(c.y-point[1])*f};
}
const packs=new Map();
export async function fetchLayer(key) {
  let item=packs.get(key);
  if(!item){
    item={};
    item.job=readPack(key).then(rows=>item.chunks=decode(rows)).catch(e=>{packs.delete(key);throw e});
  }else packs.delete(key);
  packs.set(key,item);
  for(const [k,p] of packs)if(packs.size>25&&p.chunks)packs.delete(k);
  return item.job;
}
export function viewport(c,w,h){
  const u=w/(2*scale(c.z)),v=h/(2*scale(c.z));
  return [c.x-u,c.y-v,c.x+u,c.y+v];
}
export function needs(a,c,w,h) {
  const view=viewport(c,w,h);
  return a.index.filter(([key,...box])=>c.z>=({r:8.65,s:12,b:15.15})[key[0]]&&overlaps(view,box)).map(row=>row[0]);
}
export function palette(parent){
  const span=document.createElement('span');
  span.hidden=true;
  parent.append(span);
  const p={};
  for(const k of 'land district sea river grove hill road artery road-edge lead ink quiet link paper surface line apricot rose info'.split(' ')){
    span.style.color='var(--'+(['land','district','sea','river','grove','hill','road','artery','road-edge'].includes(k)?'map-':'')+k+')';
    p[k]=getComputedStyle(span).color;
  }
  span.remove();
  return p;
}
// Clip the actual segments, not their bounding boxes. Preserve the visible
// length so a bend or a tile edge cannot erase the only usable label position.
function* segments(line,toScreen,w,h){
  let [x,y]=toScreen(line[3],line[4]);
  for(let i=5;i<line.length;i+=2){
    const [u,v]=toScreen(line[i],line[i+1]);
    const dx=u-x,dy=v-y;
    let lo=0,hi=1;
    for(const [start,delta,max] of [[x,dx,w],[y,dy,h]]){
      if(!delta){if(start<0||start>max)hi=-1;continue}
      const a=-start/delta,b=(max-start)/delta;
      lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
    }
    const length=(hi-lo)*Math.hypot(dx,dy);
    if(length>0)yield {x:x+dx*lo,y:y+dy*lo,dx:dx*(hi-lo),dy:dy*(hi-lo),length};
    x=u;y=v;
  }
}
function* along(line,toScreen,w,h,deep){
  const parts=[...segments(line,toScreen,w,h)];
  const total=parts.reduce((sum,p)=>sum+p.length,0);
  if(total<(deep?5:12))return;
  for(const fraction of deep?[.5,.32,.68,.15,.85,.42,.58,.07,.93]:[.5,.28,.72]){
    let d=total*fraction;
    for(const p of parts){
      if(d<=p.length){
        const f=d/p.length;
        yield [p.x+p.dx*f,p.y+p.dy*f,Math.atan(p.dy/(p.dx||.00001))];
        break;
      }
      d-=p.length;
    }
  }
}
function hasFeatures(rows,toScreen,w,h,c){
  for(const [kind,lines] of Object.entries(rows))for(const line of lines){
    if(!segments(line,toScreen,w,h).next().done)return true;
    if(!['building','town','water','park'].includes(kind))continue;
    // A large polygon may enclose the entire view without a visible edge.
    let inside=false;
    for(let i=5;i<line.length;i+=2){
      const x=line[i-2],y=line[i-1],u=line[i],v=line[i+1];
      if((y>c.y)!==(v>c.y)&&c.x<x+(u-x)*(c.y-y)/(v-y))inside=!inside;
    }
    if(inside)return true;
  }
  return false;
}

export function paint(canvas,a,c,w,h,p,icons,blocked,mini,moving=false) {
  const dpr=Math.min(devicePixelRatio,2),s=scale(c.z),z=c.z,ctx=canvas.getContext('2d');
  if(canvas.width!==Math.round(w*dpr))canvas.width=Math.round(w*dpr);
  if(canvas.height!==Math.round(h*dpr))canvas.height=Math.round(h*dpr);
  const screen=()=>ctx.setTransform(dpr,0,0,dpr,0,0);
  const toScreen=(x,y)=>[w/2+(x-c.x)*s,h/2+(y-c.y)*s];
  const view=viewport(c,w,h),keys=needs(a,c,w,h);
  const rows={};
  // Generalise during a gesture. Discard sub-pixel ways before building a path.
  const threshold=(moving?(z<9?3.4:2.1):.45)/s;
  const national=moving&&z<10.8;
  let detail=keys.length>0;
  const collect=chunks=>{
    for(const block of chunks){
      if(!overlaps(block.bounds,view))continue;
      if(moving&&((block.kind==='minor'&&z<15)||(block.kind==='street'&&z<13.75)||
        (['town','park','canal','stream'].includes(block.kind)&&z<12)))continue;
      if(block.kind==='minor'&&z<13)continue;
      const list=rows[block.kind]??=[];
      for(const item of block.rows){
        const b=item.bounds;
        if(b[2]-b[0]+b[3]-b[1]<threshold||!overlaps(b,view))continue;
        list.push(item.line);
      }
    }
  };
  for(const k of keys){
    const layer=packs.get(k)?.chunks;
    if(!layer)detail=false;else if(!national)collect(layer);
  }
  if(!detail||national)collect(a.base);
  const wide=z<8.65;
  screen();
  ctx.fillStyle=p.sea;ctx.fillRect(0,0,w,h);
  ctx.setTransform(dpr*s,0,0,dpr*s,dpr*(w/2-c.x*s),dpr*(h/2-c.y*s));
  ctx.lineCap=moving?'butt':'round';ctx.lineJoin=moving?'bevel':'round';
  const ext=a.outside;
  ctx.fillStyle=p.paper;ctx.fill(ext.land,'evenodd');
  ctx.save();
  ctx.clip(ext.land,'evenodd');
  ctx.globalAlpha=.115;ctx.fillStyle=p.river;ctx.fill(ext.land,'evenodd');
  // Faint engraving marks distinguish coverage from the land beyond the border.
  if(!moving){
    ctx.save();screen();
    ctx.strokeStyle=p.hill;ctx.lineWidth=.65;ctx.globalAlpha=.19;
    ctx.beginPath();
    const start=((c.x+c.y)*s-(w+h)/2)%9;
    for(let x=-start-9;x<w+h;x+=9){ctx.moveTo(x,0);ctx.lineTo(x-h,h)}
    ctx.stroke();ctx.restore();
  }
  ctx.globalAlpha=.5;ctx.strokeStyle=p.river;
  ctx.lineWidth=.85/s;ctx.stroke(ext.rivers_lake_centerlines);
  ctx.fillStyle=p.sea;ctx.fill(ext.lakes,'evenodd');
  ctx.globalAlpha=.45;ctx.strokeStyle=p.hill;
  ctx.lineWidth=1.1/s;ctx.stroke(ext.borders);
  ctx.restore();
  ctx.strokeStyle=p.river;ctx.globalAlpha=.52;ctx.lineWidth=1/s;ctx.stroke(ext.land);
  ctx.globalAlpha=1;
  // A narrow paper keyline lifts the whole UN silhouette from the quieter land.
  ctx.strokeStyle=p.paper;ctx.lineWidth=(wide?5:4)/s;
  for(const r of a.regions)ctx.stroke(r.path);
  ctx.fillStyle=p.land;ctx.fill(a.country);
  ctx.save();
  ctx.clip(a.country);
  if(wide)for(const {path,id} of a.regions){
    if(['HL','DR','RD','DI'].includes(id)){ctx.fillStyle=p.lead;ctx.globalAlpha=.84;ctx.fill(path)}
    if(['LA','TA'].includes(id)){ctx.fillStyle=p.apricot;ctx.globalAlpha=.55;ctx.fill(path)}
  }
  ctx.globalAlpha=1;
  function layer(kind,color,width=0,alpha=1,edge=null) {
    if(!rows[kind]?.length)return;
    ctx.beginPath();
    for(const line of rows[kind]){
      ctx.moveTo(line[3],line[4]);
      for(let i=5;i<line.length;i+=2)ctx.lineTo(line[i],line[i+1]);
    }
    ctx.globalAlpha=alpha;
    if(width){
      if(edge){ctx.strokeStyle=edge;ctx.lineWidth=(width+1.6)/s;ctx.stroke()}
      ctx.strokeStyle=color;ctx.lineWidth=width/s;ctx.stroke();
    }else{ctx.fillStyle=color;ctx.fill()}
    ctx.globalAlpha=1;
  }
  const road=Math.min(22,Math.max(1.1,4*2**((z-15)*.71)));
  layer('town',p.district,0,.62);
  layer('park',p.grove);
  layer('water',p.river);
  layer('building',p.hill,0,.63);
  layer('stream',p.river,Math.max(1,road*.26));
  layer('canal',p.river,Math.max(1,road*.42));
  layer('river',p.river,Math.max(1.25,road*.84),wide?.7:1);
  layer('minor',p.road,Math.max(.7,road*.4),.84);
  layer('street',p.road,road);
  layer('road',p.road,Math.max(1.2,road*1.35),1,z>=13?p['road-edge']:null);
  layer('main',wide?p.hill:p.artery,wide?.85:Math.max(1.8,road*1.85),wide?.64:1,wide?null:p['road-edge']);
  ctx.restore();
  ctx.lineWidth=(wide?1.15:1.2)/s;
  ctx.strokeStyle=p.hill;
  for(const region of a.regions)ctx.stroke(region.path);
  screen();
  const [,lat]=unproject([c.x,c.y]);
  const mpp=40075016.69*Math.cos(lat*Math.PI/180)/(2**26*s);
  // Way bounds may cross the camera even when every actual segment misses it.
  // Never infer that a deep view has visual context solely from the pack index.
  const locate=!moving&&!mini&&!icons.length&&z>=10&&ctx.isPointInPath(a.country,c.x*dpr,c.y*dpr);
  if(mini){
    const radius=Math.min(.32*h,mini.radius/mpp);
    ctx.beginPath();ctx.arc(w/2,h/2,radius,0,2*Math.PI);
    ctx.fillStyle=p.link;ctx.globalAlpha=.2;ctx.fill();ctx.globalAlpha=1;
    ctx.lineWidth=2;ctx.strokeStyle=p.link;ctx.stroke();
  }
  for(const {x,y,u,v} of icons){
    if(Math.hypot(u-x,v-y)<10)continue;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
    ctx.lineWidth=2.6;ctx.strokeStyle=p.paper;ctx.stroke();
    ctx.strokeStyle=p.lead;ctx.lineWidth=1.35;ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,3.8,0,Math.PI*2);
    ctx.fillStyle=p.apricot;ctx.fill();ctx.stroke();
  }
  const ar=state.lang==='ar',font=ar?'Alexandria':'Manrope';
  const seen=new Set(),boxes=blocked.slice();
  ctx.direction=ar?'rtl':'ltr';
  ctx.textAlign='center';ctx.textBaseline='middle';
  function label(name,x,y,size,color,weight=600,angle=0,halo=p.land) {
    if(!name||seen.has(name)||x<0||y<0||x>w||y>h)return false;
    ctx.font=weight+' '+size+'px '+font+', sans-serif';
    const width=ctx.measureText(name).width+11,height=size+9;
    const dx=(Math.abs(Math.cos(angle))*width+Math.abs(Math.sin(angle))*height)/2;
    const dy=(Math.abs(Math.cos(angle))*height+Math.abs(Math.sin(angle))*width)/2;
    const rect=[x-dx,y-dy,x+dx,y+dy];
    if(x-dx<1||y-dy<2||x+dx>w-2||y+dy>h-21||boxes.some(b=>overlaps(b,rect)))return false;
    boxes.push(rect);seen.add(name);
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.lineWidth=3.5;ctx.strokeStyle=halo;ctx.strokeText(name,0,0);
    ctx.fillStyle=color;ctx.fillText(name,0,0);ctx.restore();
    return true;
  }
  if(!mini&&z<13)for(const [arabic,english,candidates] of neighbours){
    for(const point of candidates){
      const [u,v]=toScreen(...project(...point));
      ctx.globalAlpha=.73;
      const shown=label(ar?arabic:english,u,v,w<510?11:13,p.quiet,500,0,p.paper);
      ctx.globalAlpha=1;
      if(shown)break;
    }
  }
  function roadLabels(){
    for(const key of ['main','road','street','minor','river']){
      if(key==='street'&&z<14.2||key==='minor'&&z<17)continue;
      for(const line of rows[key]||[]){
        const name=line[ar?1:2];
        if(!name||seen.has(name))continue;
        for(const [x,y,angle] of along(line,toScreen,w,h,z>=17)){
          const u=c.x+(x-w/2)/s,v=c.y+(y-h/2)/s;
          if(!ctx.isPointInPath(a.country,u*dpr,v*dpr))continue;
          const size=z>=17?13:key==='main'?12:11;
          const color=key==='river'?p.info:p.ink;
          if(label(name,x,y,size,color,500,angle,p.road))break;
          if(z>=17&&label(name,x,y,11,color,500,angle,p.road))break;
        }
      }
    }
  }
  let nearest=Infinity,place='';
  let streetsFirst=z>=17;
  // Landmarks precede street labels, which precede broad neighbourhood names
  // at building scale. Zooming through a name keeps the street in view.

  for(const [rank,x,y,arabic,english] of a.places){
    if(streetsFirst&&rank>=0){roadLabels();streetsFirst=false}
    if(rank===-1&&z<14||rank===1&&z<8||rank===2&&z<11||rank===3&&z<10)continue;
    if(wide&&!['القنيطرة','حلب','دمشق','درعا','حماة','حمص','إدلب','السويداء','دير الزور','الحسكة','القامشلي','الرقة','تدمر','اللاذقية','طرطوس'].includes(arabic))continue;
    if(wide&&icons.some(g=>({دمشق:'damascus',حلب:'aleppo',درعا:'daraa',اللاذقية:'coast',طرطوس:'coast'})[arabic]===g.region))continue;
    const name=ar?arabic:english;
    if(!name)continue;
    if(locate){
      const dist=(x-c.x)**2+(y-c.y)**2;
      if(dist<nearest){nearest=dist;place=name}
    }
    if(x<view[0]||y<view[1]||x>view[2]||y>view[3])continue;
    const [u,v]=toScreen(x,y);
    const size=rank===0?(wide?(w<500?11:13):16):rank===2?14:12;
    const offsets=rank<0?[-15,16,-34,35]:wide&&arabic==='القنيطرة'?[-12,15,27]:[-12];
    if(offsets.some(dy=>label(name,u,v+dy,size,rank<0?p.link:rank===0?p.ink:p.quiet,rank<=0?700:500))){
      ctx.beginPath();ctx.arc(u,v,rank<=0?3:2,0,2*Math.PI);
      ctx.fillStyle=rank<0?p.link:p.hill;ctx.fill();
    }
  }
  if(z>11&&z<17&&(!moving||z>14.2))roadLabels();
  if(locate&&place&&!seen.size&&!hasFeatures(rows,toScreen,w,h,c)){
    const km=Math.sqrt(nearest)*s*mpp/1000;
    const distance=km<1?Math.round(km*1000)+' '+t('metre'):Math.round(km)+' '+t('km');
    label(t('mapNear')+' '+place+(ar?'، ':', ')+distance,w/2,h/2,13,p.quiet);
  }
  ctx.direction=ar?'rtl':'ltr';
  if(!mini&&h>=301){
    const steps=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000,20000,50000,100000,200000];
    const distance=steps.filter(d=>d/mpp<88).pop()||1;
    const x=14,y=wide&&w<525?35:h-29,len=distance/mpp;
    ctx.font='600 11px '+font;ctx.textAlign='left';
    const caption=(distance>=1000?distance/1000:distance)+' '+t(distance>=1000?'km':'metre');
    ctx.fillStyle=ctx.strokeStyle=p.quiet;
    ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x,y);ctx.lineTo(x+len,y);ctx.lineTo(x+len,y-4);
    ctx.lineWidth=3.5;ctx.strokeStyle=p.paper;ctx.stroke();ctx.strokeText(caption,x,y-13);
    ctx.strokeStyle=p.quiet;ctx.lineWidth=1.5;ctx.stroke();ctx.fillText(caption,x,y-13);
  }
  canvas.dataset.labels=seen.size;
  canvas.dataset.detail=moving?'moving':keys.length&&detail?'ready':keys.length?'pending':'base';
}
