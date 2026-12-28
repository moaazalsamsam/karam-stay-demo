import {state,t,loc,areaOf,money,dollars,quote,period,bdi,img,badge,icon} from './ui.js';
import {project,scale} from './projection.js';

export const point=l=>project(l.lng,l.lat);
const clip=(x,l,r)=>Math.max(l,Math.min(x,r));
const mean=(group,k)=>group.reduce((v,p)=>v+p[k],0)/group.length;
const collides=(r,b)=>r[0]<b[2]+5&&r[2]>b[0]-5&&r[1]<b[3]+5&&r[3]>b[1]-5;
const size=(x,y,w,h)=>[x-w/2,y-h/2,x+w/2,y+h/2];
export function inView(c,w,h,list) {
  const s=scale(c.z);
  return list.flatMap(home=>{
    const [u,v]=point(home),x=w/2+(u-c.x)*s,y=h/2+(v-c.y)*s;
    return x>=-1e-7&&y>=-1e-7&&x<=w+1e-7&&y<=h+1e-7?[{x,y,home,region:areaOf(home).region}]:[];
  });
}
function placement(g,blocked,w,h) {
  // Closest free rectangle to the real projected point. Honour the bottom credits.
  const {width,height,x,y}=g;
  const left=width/2+5,right=w-5-width/2,top=height/2+5,bottom=h-23-height/2;
  let best,score=Infinity;
  const [dx,dy]=g.wide?({
    rif:[width*.93,-4],damascus:[-width*.55,-height*1.05],
    daraa:[w<525&&h>=301?-width*.46:width*.46,height*.69],aleppo:[width*.6,-height*.83],coast:[-width*.52,-height*.84]
  }[g.region]):[0,0];
  const px=clip(x+dx,left,right),py=clip(y+dy,top,bottom);
  const xs=[px,left,right],ys=[py,top,bottom];
  for(const [a,b,c,d] of blocked){
    xs.push(a-6-width/2,c+6+width/2);
    ys.push(b-6-height/2,d+6+height/2);
  }
  for(const u of xs)for(const v of ys){
    if(u<left||u>right||v<top||v>bottom)continue;
    const dist=(u-px)**2+(v-py)**2;
    if(dist>=score)continue;
    const box=size(u,v,width,height);
    if(blocked.some(b=>collides(box,b)))continue;
    best={u,v,box};score=dist;
  }
  return best&&{...best,distance:Math.sqrt(score)};
}
function marker(group,wide,named,small) {
  const coast=group[0].region==='coast',homes=group.map(i=>i.home).filter(Boolean);
  const region=group[0].region;
  const same=homes.every(l=>l.area===homes[0].area);
  const city=named&&!same&&region==='daraa'&&group.every(i=>i.region===region);
  const title=coast?t('mpCoast'):wide||city?t('ex'+region[0].toUpperCase()+region.slice(1)):named&&same?loc(areaOf(homes[0]).name):'';
  const single=!wide&&homes.length===1;
  const price=Math.min(...homes.map(quote));
  const longer=['half','yearly','monthly'].includes(state.filters?.stay);
  const width=coast?(small?119:144):wide?(small?123:150)+(longer?16:0):single?88:
    Math.min(184,Math.max(longer?139:122,54+title.length*7.4));
  const height=coast?(small?47:58):wide?(small?49:59):!single&&title?49:46;
  return {x:mean(group,'x'),y:mean(group,'y'),width,height,region,title,price,coast,single,homes,wide};
}
export function layout(visible,c,w,h,mini,wheelPin) {
  const blocked=[],icons=[];
  if(mini)return {blocked,icons};
  const wide=c.z<8.65,small=w<525||h<420,tiny=h<301;
  const side=w-54;
  blocked.push([side,3,w,100],[w-112,h-70,w,h]);
  if(!tiny)blocked.push(wide&&w<525?[0,0,90,50]:[0,h-55,90,h]);
  const groups=new Map();
  for(const item of visible){
    if(!wide&&wheelPin?.id===item.home.id){
      const g=marker([item],false,false,small);
      const {u,v}=wheelPin,box=size(u,v,g.width,g.height);
      icons.push({...g,u,v,box,small});blocked.push(box);
      continue;
    }
    const key=wide?item.region:c.z<14.25?item.home.area:item.home.id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(item);
  }
  if(wide){
    const [x,y]=project(35.9,35.28),u=w/2+(x-c.x)*scale(c.z),v=h/2+(y-c.y)*scale(c.z);
    if(u>=0&&u<=w&&v>=0&&v<=h)groups.set('coast',[{region:'coast',x:u,y:v}]);
  }
  // Place large groups first. If labels would have to move too far, combine
  // nearby groups and lay out again. The IDs, count and minimum always travel together.
  const controls=blocked.length,reserved=icons.length;
  const pending=[...groups.values()].sort((a,b)=>b.length-a.length);
  if(!wide&&c.z<14.25){
    // Avoid obscuring most of the street grid with neighbourhood callouts.
    const spacing=small?81:69;
    for(let i=0;i<pending.length;i++){
      const group=pending[i];
      for(let j=pending.length-1;j>i;j--){
        const other=pending[j];
        const distance=Math.hypot(mean(group,'x')-mean(other,'x'),1.27*(mean(group,'y')-mean(other,'y')));
        if(distance<spacing){group.push(...other);pending.splice(j,1)}
      }
    }
  }
  for(let i=0;i<pending.length;i++){
    const group=pending[i];
    let g=marker(group,wide,c.z<14.25,small);
    let pos=placement(g,blocked,w,h);
    if(!wide&&(!pos||pos.distance>90)&&g.title&&!g.single){
      g=marker(group,false,false,small);
      pos=placement(g,blocked,w,h);
    }
    if(!wide&&i>0&&(!pos||pos.distance>Math.max(72,Math.min(112,w*.19)))&&c.z<17.5){
      let j=0;
      const dist=el=>Math.hypot(g.x-el.x,g.y-el.y);
      for(let n=1;n<i;n++)if(dist(icons[reserved+n])<dist(icons[reserved+j]))j=n;
      pending[j].push(...group);pending.splice(i,1);
      blocked.splice(blocked.length-(i-j));icons.splice(reserved+j);i=j-1;continue;
    }
    if(!pos&&wide){
      // A greedy choice can strand a territory in a very short pane. Pack all
      // five callouts again, including the coast, in two north-to-south columns.
      icons.length=0;blocked.length=controls;
      const ordered=pending.map(items=>marker(items,true,true,true)).sort((a,b)=>a.y-b.y);
      // In less than three rows, put the non-interactive coast label
      // on one line above two rows of offers. Reserve the tool column.
      const short=h<174;
      const banner=short&&ordered.some(item=>item.coast);
      if(banner)ordered.sort((a,b)=>Number(b.coast)-Number(a.coast));
      const width=Math.min((w-72)/2,Math.max(...ordered.map(o=>o.width)));
      const rowHeight=short?44:Math.min(49,Math.floor((h-42)/3));
      for(const [n,item] of ordered.entries()){
        const index=banner?n-1:n;
        const height=index<0?22:rowHeight;
        const span=index<0?2*width+6:width;
        const u=5+span/2+(index%2===1?width+6:0);
        const v=index<0?16:5+(banner?28:0)+height/2+Math.floor(index/2)*(rowHeight+6);
        const box=size(u,v,span,height);
        icons.push({...item,width:span,height,u,v,box,small:true});blocked.push(box);
      }
      break;
    }
    if(!pos)continue;
    icons.push({...g,...pos,wide,small});blocked.push(pos.box);
  }
  return {blocked,icons};
}
function contents(g){
  if(g.coast)return '<strong>'+g.title+'</strong><small>'+t('exSoon')+'</small>';
  const unit='<span class="mp-unit" data-period="'+state.filters.stay+'">'+period()+'</span>';
  if(g.single)return money(g.price)+unit;
  if(g.title)return '<strong>'+g.title+'<span class="mp-count">'+icon('home',13)+bdi(g.homes.length)+'</span></strong><small><span class="mp-cost">'+t('mpFrom')+' '+money(g.price)+'</span>'+unit+'</small>';
  return '<small><span class="mp-count">'+icon('home',13)+bdi(g.homes.length)+'</span><span class="mp-cost">'+t('mpFrom')+' '+money(g.price)+'</span></small>'+unit;
}
export function drawPins(root,icons,selected,hover){
  const used=new Set();
  for(const g of icons){
    const ids=g.homes.map(l=>l.id).join(' ');
    const key=g.coast?'coast':ids;
    let el=root.querySelector('[data-key="'+key+'"]');
    if(!el){
      el=document.createElement(g.coast?'div':'button');
      el.dataset.key=key;
      root.append(el);
    }
    if(el.dataset.title!==g.title||el.dataset.wide!==String(g.wide)){
      el.dataset.title=g.title;el.dataset.wide=g.wide;
      el.className=g.coast?'mp-coast':g.wide?'mp-offer':g.single?'mp-pin':'mp-group';
      el.innerHTML=contents(g);
      if(!g.coast){
        el.dataset.region=g.region;
        el.dataset.ids=ids;el.dataset.min=g.price;el.dataset.count=g.homes.length;
        const name=g.single?loc(g.homes[0].name):g.title||t('exHomes');
        const count=g.homes.length;
        const noun=count===1||state.lang==='ar'&&count>10?t('mpHome'):t('mpHomes');
        const amount=state.lang==='ar'&&count===2?t('mpTwoHomes'):count+' '+noun;
        el.setAttribute('aria-label',name+' · '+(g.single?'':amount+' · '+t('mpFrom')+' ')+dollars(g.price)+' '+period());
      }
    }
    el.classList.toggle('compact',g.small);
    el.classList.toggle('active',g.homes.some(l=>l.id===hover||l.id===selected));
    el.style.width=g.width+'px';el.style.height=g.height+'px';
    el.style.transform='translate('+Math.round(g.u-g.width/2)+'px,'+Math.round(g.v-g.height/2)+'px)';
    used.add(el);
  }
  for(const el of [...root.children])if(!used.has(el))el.remove();
}
export function preview(panel,g,w,h){
  const l=g?.homes?.[0];
  panel.hidden=!l;
  if(!l)return;
  if(panel.dataset.id!==l.id){
    panel.dataset.id=l.id;
    panel.innerHTML='<a href="#listing-'+l.id+'"><figure>'+img(l.images[0],t('ldAlt_'+l.images[0]),false)+badge()+'</figure><div><strong>'+loc(l.name)+'</strong><span>'+money(g.price)+' '+period()+'</span><b>'+t('mapGo')+' '+icon('arrow',15)+'</b></div></a><button aria-label="'+t('close')+'">'+icon('close',17)+'</button>';
  }
  const width=panel.offsetWidth,height=panel.offsetHeight;
  const x=clip(g.u-width/2,6,w-width-56);
  const y=g.v>height+31?g.v-height-27:g.v+27;
  panel.style.left=x+'px';panel.style.top=clip(y,6,h-height-21)+'px';
}
