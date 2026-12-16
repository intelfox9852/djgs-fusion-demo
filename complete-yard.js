import {installSatellite} from './yard-satellite.js?v=1.6.5';
import {finishYard} from './yard-finish.js?v=1.6.5';
import * as T from 'three/webgpu';

export async function loadCompleteYard(scene){
 const metadata=await fetch('data/yard-complete.json?v=1.6.0').then(r=>{if(!r.ok)throw Error('完整梁场元数据加载失败');return r.json();});
 const parts=await Promise.all(metadata.displayFiles.map(async file=>{
  for(let i=0;i<2;i++){
   try{
    const r=await fetch(file+'?v=1.6.0');
    if(!r.ok)throw Error('梁场资源加载失败');
    return await r.arrayBuffer();
   }catch(e){if(i)throw e;await new Promise(r=>setTimeout(r,850));}
  }
 }));
 const data=await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const glb=await scene.loader.parseAsync(data,new URL('.',location.href).href);
 const root=glb.scene;root.name='连宿二期梁场完整场景';root.userData.completeYard=metadata;scene.scene.add(root);scene.yardGroup=root;scene.completeYardMetadata=metadata;
 const sky=document.createElement('canvas');sky.width=1024;sky.height=512;const context=sky.getContext('2d'),gradient=context.createLinearGradient(0,0,0,512);gradient.addColorStop(0,'#477dae');gradient.addColorStop(.4,'#86b1da');gradient.addColorStop(.48,'#e6f1f7');gradient.addColorStop(.52,'#b9c4c1');gradient.addColorStop(1,'#697969');context.fillStyle=gradient;context.fillRect(0,0,1024,512);const sun=context.createRadialGradient(700,140,0,700,140,85);sun.addColorStop(0,'#ffffff');sun.addColorStop(.18,'#fff9e4');sun.addColorStop(1,'#ffffff00');context.fillStyle=sun;context.fillRect(610,50,180,180);const environment=new T.CanvasTexture(sky);environment.colorSpace=T.SRGBColorSpace;environment.mapping=T.EquirectangularReflectionMapping;scene.yardEnvironment=environment;
 const boxes=[],beams=[];root.traverse(o=>{if(/^xiangliang\d+$/.test(o.name))boxes.push(o);if(/^Tliang\d+$/.test(o.name))beams.push(o);if(o.isMesh){o.castShadow=false;o.receiveShadow=false;o.userData.yardScenery=true;scene.pickables.push(o);}});
 boxes.sort((a,b)=>a.name.localeCompare(b.name));beams.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
 const codes=scene.project.yardCodes.slice().sort((a,b)=>{const ra=scene.byCode.get(a),rb=scene.byCode.get(b);return (ra.alias==='Y-0231'?-2:scene.stageState[a]?.stage===7?1:0)-(rb.alias==='Y-0231'?-2:scene.stageState[b]?.stage===7?1:0)||a.localeCompare(b);});
 const sources=[...boxes,...beams];if(sources.length<codes.length)throw Error('完整梁场可关联梁片数量不足');
 finishYard(scene,root);installSatellite(scene,root);const binding=[];
 codes.forEach((code,i)=>{
  const source=sources[i],record=scene.byCode.get(code),box=new T.Box3().setFromObject(source),center=box.getCenter(new T.Vector3()).toArray(),size=box.getSize(new T.Vector3()).toArray();
  source.traverse(o=>{if(!o.isMesh)return;const mats=(Array.isArray(o.material)?o.material:[o.material]).map(m=>m.clone());o.material=Array.isArray(o.material)?mats:mats[0];o.userData.yardMaterialState=mats.map(m=>({color:m.color?.clone(),emissive:m.emissive?.clone()}));o.userData.code=code;});
  source.userData.code=code;scene.yardModels.push({root:source,code,center,size,ready:true,sourceName:source.name,focusHeading:source.name.startsWith('xiangliang')?4.71:.15,focusPitch:source.name.startsWith('xiangliang')?-.12:-.55});
  binding.push({code,alias:record.alias,sourceName:source.name,center,size,mode:'台账关联编码'});
  if(record.alias==='Y-0231')scene.label(root,[center[0],box.max.y+5,center[2]],'Y-0231 / 存梁待架','#80f3df',code);
 });
 scene.yardBinding=binding;scene.yardFocus={center:[-5,4,-138],range:733,heading:.23,pitch:-.54};scene.yardCamera={center:[-88,5,-190],range:190,heading:1.2,pitch:-.43};
 scene.yardDevicePositions=[[-92,12,-200],[70,24,-180],[-37,5,96],[170,7,-70]];
 scene.yardReady=true;scene.syncVisibility();return root;
}

export function restoreYardMaterial(mesh){
 const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];mats.forEach((m,i)=>{const base=mesh.userData.yardMaterialState?.[i];if(base?.color)m.color.copy(base.color);if(base?.emissive)m.emissive.copy(base.emissive);});
}
export function highlightYardMaterial(mesh){
 for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){if(m.color)m.color.set('#56e5cb');if(m.emissive)m.emissive.set('#124d43');}
}
