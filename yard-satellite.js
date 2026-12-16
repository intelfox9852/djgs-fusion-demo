import * as T from 'three/webgpu';

// Split the existing terrain in texture space, including the river cut and bank faces.
function clip(poly,k,v,sign){
 const out=[];
 for(let j=0;j<poly.length;j++){
  const a=poly[j],b=poly[(j+1)%poly.length];
  const da=(a[k]-v)*sign,db=(b[k]-v)*sign;
  if(da>=0)out.push(a);
  if(da*db<0)out.push(a.map((x,i)=>x+(b[i]-x)*da/(da-db)));
 }
 return out;
}
function split(mesh){
 const g=mesh.geometry,{position,normal,uv}=g.attributes;
 const buckets=Array.from({length:36},()=>[]);
 const point=i=>[uv.getX(i),1+uv.getY(i),position.getX(i),position.getY(i),position.getZ(i),normal.getX(i),normal.getY(i),normal.getZ(i)];
 for(let i=0;i<g.index.count;i+=3){
  const tri=[0,1,2].map(k=>point(g.index.getX(i+k)));
  const range=k=>tri.map(p=>Math.max(0,Math.min(5,Math.floor(6*p[k]))));
  const x=range(0),y=range(1);
  for(let j=Math.min(...y);j<=Math.max(...y);j++)for(let h=Math.min(...x);h<=Math.max(...x);h++){
   let poly=clip(clip(tri,0,h/6,1),0,(h+1)/6,-1);
   poly=clip(clip(poly,1,j/6,1),1,(j+1)/6,-1);
   for(let k=2;k<poly.length;k++)buckets[j*6+h].push(poly[0],poly[k-1],poly[k]);
  }
 }
 const geometry=new T.BufferGeometry(),pos=[],norm=[],coords=[],tiles=[];
 buckets.forEach((points,id)=>{
  if(!points.length)return;
  const bounds=new T.Box3();
  geometry.addGroup(pos.length/3,points.length,tiles.length);
  for(const [u,v,x,y,z,a,b,c] of points){
   pos.push(x,y,z);norm.push(a,b,c);coords.push(u,v);
   bounds.expandByPoint(new T.Vector3(x,y,z).applyMatrix4(mesh.matrixWorld));
  }
  const material=mesh.material.clone();
  tiles.push({id,bounds,material});
 });
 for(const [name,array,size] of [['position',pos,3],['normal',norm,3],['uv',coords,2]])geometry.setAttribute(name,new T.Float32BufferAttribute(array,size));
 return {geometry,tiles};
}
export function installSatellite(manager,root){
 let mesh;
 root.traverse(o=>{if(o.isMesh&&o.name==='sihong_ditu-Material_#1')mesh=o;});
 if(!mesh)return;
 const loader=new T.TextureLoader().setPath('yard-l19/');
 const tune=t=>{
  t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=8;t.needsUpdate=true;
  return t;
 };
 // Do not hold up entry. Keep the GLB image if the overview fails.
 loader.load('base.jpg',base=>{
  tune(base);const {geometry,tiles}=split(mesh);
  if(!tiles.length)return;
  mesh.geometry=geometry;mesh.material=tiles.map(t=>{t.material.map=base;return t.material;});
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),cam=manager.camera;
  let last=-Infinity,loading=0;
  const info=manager.yardSatellite={level:19,tiles,errors:0};
  manager.updateSatellite=now=>{
   if(now-last<220)return;
   last=now;
   const active=root.visible;
   const max=active?6:0;
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem,cam.reversedDepth);
   const visible=tiles.filter(t=>active&&frustum.intersectsBox(t.bounds)&&t.bounds.distanceToPoint(cam.position)<1650);
   const score=t=>t.bounds.distanceToPoint(cam.position)+.75*t.bounds.distanceToPoint(manager.controls.target);
   visible.sort((a,b)=>score(a)-score(b));
   const wanted=new Set(visible.slice(0,max));
   for(const t of tiles){
    t.wanted=wanted.has(t);
    if(!t.wanted&&t.material.map!==base){
     t.material.map.dispose();t.material.map=base;
    }
   }
   for(const t of wanted){
    if(loading>=2)break;
    if(t.pending||t.material.map!==base||now<t.retry)continue;
    const col=t.id%6,row=Math.floor(t.id/6);
    loading++;t.pending=true;
    loader.load(row+'-'+col+'.jpg',tex=>{
     t.pending=false;loading--;
     if(!t.wanted){tex.dispose();return;}
     tune(tex);
     tex.repeat.set(6*2880/2896,6*2400/2416);
     tex.offset.set((8-col*2880)/2896,(8-row*2400)/2416);
     tex.updateMatrix();t.material.map=tex;
     manager.requestRender();
    },undefined,()=>{loading--;t.pending=false;t.retry=performance.now()+30000;info.errors++;});
   }
  };
 },undefined,()=>console.warn('梁场卫片暂不可用，保留原底图'));
}
