import * as T from 'three/webgpu';
import {texture,vec2,vec3,float,uv} from 'three/tsl';
let resourcesPromise;
// A dropped tile should not require reloading other modules.
export async function loadTile(loader,url){
 try{return await loader.loadAsync(url);}
 catch{
  await new Promise(r=>setTimeout(r,850));
  try{return await loader.loadAsync(url);}
  catch{throw Error('影像资源加载失败');}
 }
}
export async function regionalResources(){
 return resourcesPromise||=fetch('data/context-terrain.json?v=1.6.0').then(r=>{if(!r.ok)throw Error('区域背景元数据加载失败');return r.json();}).then(async metadata=>{
  const pieces=metadata.imagePieces||[{image:metadata.image,v0:0,v1:1,textureV0:0,textureV1:1}];
  const maps=await Promise.all(pieces.map(p=>loadTile(new T.TextureLoader(),p.image+'?v=1.6.0').then(t=>{t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=8;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;return t;})));
  return {metadata,maps,pieces};
 }).catch(e=>{resourcesPromise=null;throw e;});
}
export function regionalColor(coords,resources){
 let rgb=vec3(0);const v=coords.y.clamp(0,1);
 for(let i=0;i<resources.pieces.length;i++){
  const p=resources.pieces[i],a=p.textureV0??p.v0,b=p.textureV1??p.v1;
  const local=vec2(coords.x,v.sub(a).div(b-a)),inside=v.greaterThanEqual(p.v0).and(i===resources.pieces.length-1?v.lessThanEqual(p.v1):v.lessThan(p.v1));
  rgb=rgb.add(texture(resources.maps[i],local).rgb.mul(inside.select(float(1),float(0))));
 }
 return rgb;
}
function regionalMaterial(coords,resources){const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.colorNode=regionalColor(coords,resources);m.userData={imageryLevel:resources.metadata.imageLevel,maps:resources.maps};return m;}
export async function createYardBackdrop(origin){
 const resources=await regionalResources(),b=resources.metadata.boundsEN,p=[[-32000,-.5,-32000],[32000,-.5,-32000],[32000,-.5,32000],[-32000,-.5,32000]],coords=p.map(q=>[(q[0]+origin.east-b[0])/(b[2]-b[0]),(b[3]-origin.north+q[2])/(b[3]-b[1])]);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p.flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute(coords.flat(),2));g.setIndex([0,2,1,0,3,2]);
 const mesh=new T.Mesh(g,regionalMaterial(uv(),resources));mesh.name='梁场示意布置区域背景';mesh.userData.displayReference=true;return mesh;
}
export async function loadContextTerrain(bid){
 const resources=await regionalResources(),response=await fetch(`models/${bid}-context.json.gz?v=1.6.0`);if(!response.ok)throw Error('区域背景模型加载失败');
 const d=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json(),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(d.positions.flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute(d.uv.flat(),2));g.setIndex(d.indices);g.computeBoundingSphere();
 const mesh=new T.Mesh(g,regionalMaterial(uv(),resources));mesh.name=bid+' regional level-14 terrain';mesh.userData.contextTerrain={bid,kind:'外围低精度DEM / 500m衔接带'};mesh.userData.contextMetadata=resources.metadata.models.find(m=>m.bridge===bid);return mesh;
}
