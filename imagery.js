import {regionalResources,regionalColor,loadTile} from './context-terrain.js?v=1.6.1';
import * as T from 'three/webgpu';
import {uv,texture,vec2,vec3,float,mix,smoothstep} from 'three/tsl';

// The strip texture coordinates refer to the unchanged complete geographic
// extent. No camera-dependent stretching or generated positional correction.
export async function loadImageryMaterial(meta,mode,geography){
 const loader=new T.TextureLoader(),maps=await Promise.all(meta.pieces.map(p=>loadTile(loader,p[mode==='ai'?'ai':'original']+'?v=1.4.0')));let rgb=vec3(0);const coords=uv();
 for(let i=0;i<meta.pieces.length;i++){
  const p=meta.pieces[i],map=maps[i];map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.anisotropy=4;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
  const local=vec2(coords.x,coords.y.sub(p.v0).div(p.v1-p.v0));const inside=coords.y.greaterThanEqual(p.v0).and(i===meta.pieces.length-1?coords.y.lessThanEqual(p.v1):coords.y.lessThan(p.v1));rgb=rgb.add(texture(map,local).rgb.mul(inside.select(float(1),float(0))));
 }
 const regional=await regionalResources(),region=regional.metadata,b=meta.boundsLocalEN,o=geography.origin,rb=region.boundsEN;
 const east=coords.x.mul(b[2]-b[0]).add(b[0]+o.east),north=float(b[3]+o.north).sub(coords.y.mul(b[3]-b[1]));
 const regionalUV=vec2(east.sub(rb[0]).div(rb[2]-rb[0]),float(rb[3]).sub(north).div(rb[3]-rb[1]));
 const edgeX=coords.x.min(float(1).sub(coords.x)).mul(b[2]-b[0]),edgeY=coords.y.min(float(1).sub(coords.y)).mul(b[3]-b[1]);
 rgb=mix(regionalColor(regionalUV,regional),rgb,smoothstep(float(0),float(150),edgeX.min(edgeY)));
 const material=new T.MeshBasicNodeMaterial({side:T.DoubleSide});material.colorNode=rgb;material.userData={imageryMode:mode,source:meta.sourceName,maps,pieces:meta.pieces,regionalMaps:regional.maps};return material;
}
