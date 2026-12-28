// North-up Web Mercator, integer coordinates in the data at zoom 18 (256px world at z0).
export const world=2**26;
const radians=Math.PI/180;
export function project(lng,lat) {
  return [(lng-36)*world/360,(.104-Math.asinh(Math.tan(lat*radians))/(2*Math.PI))*world];
}
export const unproject=([x,y])=>[36+x*360/world,Math.atan(Math.sinh((.104-y/world)*2*Math.PI))/radians];
export const scale=z=>2**(z-18);
export function zoomAt(camera,z,dx,dy) {
  const offset=1/scale(camera.z)-1/scale(z);
  return {x:camera.x+dx*offset,y:camera.y+dy*offset,z};
}
export async function readPack(file) {
  const response=await fetch('geo/'+file+'.json');
  if(!response.ok)throw Error('Missing layer '+file);
  const bytes=Uint8Array.from(atob(await response.json()),c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}
