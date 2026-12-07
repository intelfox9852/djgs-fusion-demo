import * as T from 'three/webgpu';
import {uv,texture,vec2,vec3,float} from 'three/tsl';

// The strip texture coordinates refer to the unchanged complete geographic
// extent. No camera-dependent stretching or generated positional correction.
export async function loadImageryMaterial(meta,mode){
 const loader=new T.TextureLoader(),maps=await Promise.all(meta.pieces.map(p=>loader.loadAsync(p[mode==='ai'?'ai':'original']+'?v=1.4.0')));let rgb=vec3(0);const coords=uv();
 for(let i=0;i<meta.pieces.length;i++){
  const p=meta.pieces[i],map=maps[i];map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.anisotropy=4;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
  const local=vec2(coords.x,coords.y.sub(p.v0).div(p.v1-p.v0));const inside=coords.y.greaterThanEqual(p.v0).and(i===meta.pieces.length-1?coords.y.lessThanEqual(p.v1):coords.y.lessThan(p.v1));rgb=rgb.add(texture(map,local).rgb.mul(inside.select(float(1),float(0))));
 }
 const material=new T.MeshBasicNodeMaterial({side:T.DoubleSide});material.colorNode=rgb;material.userData={imageryMode:mode,source:meta.sourceName,maps,pieces:meta.pieces};return material;
}
