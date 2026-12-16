import * as T from 'three/webgpu';

// Tiled metric finishes. Preserve UV0 for lettering, facades and original beam maps.
function surface(kind,rand){
 const n=512,base=new Uint8ClampedArray(n*n*4),normal=new Uint8ClampedArray(n*n*4),rough=new Uint8ClampedArray(n*n*4);
 const noise=Float32Array.from({length:n*n},()=>rand()-.5);
 function field(x,y,s){
  const a=Math.floor(x/s),b=Math.floor(y/s),u=x/s-a,v=y/s-b;
  const sample=(i,j)=>noise[((b+j)%(n/s))*n+(a+i)%(n/s)];
  return (1-v)*((1-u)*sample(0,0)+u*sample(1,0))+v*((1-u)*sample(0,1)+u*sample(1,1));
 }
 const slab=kind==='slab',roof=kind==='roof',road=kind==='road';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,k=i*4,a=noise[i],b=noise[y*n+(x+1)%n],c=noise[(y+1)%n*n+x];
  const patina=field(x,y,128)*22+field(x,y,32)*12+field(x,y,8)*10;
  const joint=slab?Math.min(x%256,y%256,256-x%256,256-y%256):100;
  const rib=roof?Math.sin(x*Math.PI/8):0;
  const value=(slab?135:road?66:211)+a*(road?62:30)+patina*(kind==='turf'?3:1)-61*Math.exp(-joint*.66)+rib*15+(slab?((x>>8)^(y>>8))*5:0);
  base[k]=value;base[k+1]=value+(road?4:0);base[k+2]=value+(slab?-4:road?7:0);
  normal[k]=128+(b-a)*(road?84:42)+rib*56;normal[k+1]=128+(c-a)*(road?84:42);normal[k+2]=248;
  rough[k+1]=(roof?120:208)+a*34+patina;
  base[k+3]=normal[k+3]=rough[k+3]=255;
 }
 function map(data,color=false){
  const t=new T.DataTexture(new Uint8Array(data.buffer),n,n);
  t.channel=1;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.anisotropy=8;if(color)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;
 }
 return {map:map(base,true),normalMap:map(normal),roughnessMap:map(rough)};
}
function metricUV(mesh,size,plan){
 const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
 const v=new T.Vector3(),axis=new T.Vector3();
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
  if(n)axis.fromBufferAttribute(n,i).transformDirection(mesh.matrixWorld);
  const wall=!plan&&Math.abs(axis.y)<.6;
  uv[i*2]=(wall&&Math.abs(axis.x)>.7?v.z:v.x)/size;
  uv[i*2+1]=(wall?v.y:v.z)/size;
 }
 g.setAttribute('uv1',new T.BufferAttribute(uv,2));
}
function landscape(root,lawn,rand){
 if(!lawn)return;
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 function grass(x,z){ray.ray.origin.set(x,4,z);return ray.intersectObject(lawn,false).length>0;}
 const locations=[];
 for(let x=-86;x<285;x+=9)for(let z=-180;z<131;z+=9){
  const a=x+rand()*2,b=z+rand()*2;
  if(!grass(a,b)||!grass(a-2,b)||!grass(a+2,b)||!grass(a,b-2)||!grass(a,b+2))continue;
  if(grass(a-8,b)&&grass(a+8,b)&&grass(a,b-8)&&grass(a,b+8)&&rand()>.13)continue;
  locations.push([a,b,.68+rand()*.54]);
 }
 if(!locations.length)return;
 const shape=new T.IcosahedronGeometry(1,2),pos=shape.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),r=1+.13*Math.sin(12*x+8*z)*Math.cos(14*y-6*x);
  pos.setXYZ(i,x*r,y*r,z*r);
 }
 shape.computeVertexNormals();
 const trunks=new T.InstancedMesh(new T.CylinderGeometry(.1,.19,1,7),new T.MeshStandardMaterial({color:0x62513b}),locations.length);
 const crowns=new T.InstancedMesh(shape,new T.MeshStandardMaterial({roughness:.96}),locations.length*6);
 const inverse=root.matrixWorld.clone().invert();
 function place(batch,i,x,y,z,w,h,d){
  const m=new T.Matrix4().makeRotationY(rand()*6.28).scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
  batch.setMatrixAt(i,m.premultiply(inverse));
 }
 locations.forEach(([x,z,s],i)=>{
  place(trunks,i,x,1.65*s,z,1,3.4*s,1);
  const hue=.215+.065*rand();
  for(let j=0;j<6;j++){
   const a=j*1.257,r=j?s*1.08:0;
   place(crowns,i*6+j,x+r*Math.cos(a),s*(j?3.5+rand():5),z+r*Math.sin(a),1.24*s,1.72*s,1.3*s);
   crowns.setColorAt(i*6+j,new T.Color().setHSL(hue,.45,.07+.071*rand()));
  }
 });
 for(const batch of [trunks,crowns]){batch.castShadow=batch.receiveShadow=true;root.add(batch);}
}
export function finishYard(manager,root){
 let seed=1872;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const slab=surface('slab',rand),road=surface('road',rand),turf=surface('turf',rand),roof=surface('roof',rand);
 let lawn;
 root.updateMatrixWorld(true);
 root.traverse(o=>{
  if(!o.isMesh)return;
  const m=o.material,name=o.name,id=m.name;
  const bounds=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
  o.castShadow=bounds.max.y>.45&&bounds.max.x>-280&&bounds.min.x<340&&bounds.min.z<180&&bounds.max.z>-450;
  o.receiveShadow=true;
  if(m.map&&m.map.anisotropy!==8){
   m.map.anisotropy=8;m.map.minFilter=T.LinearMipmapLinearFilter;m.map.generateMipmaps=true;m.map.needsUpdate=true;
  }
  const ground=name.startsWith('dimian01-')&&id==='Material #7',asphalt=name==='路面',steelRoof=id==='Material #8',beam=/^(xiangliang|Tliang)/.test(name)&&!name.includes('3_Default');
  if(ground||asphalt||steelRoof||beam){
   const maps=ground||beam?slab:asphalt?road:roof;
   metricUV(o,ground?10:asphalt?4:beam?2.8:9.6,ground||asphalt);
   if(ground||asphalt){m.map=maps.map;m.color.set(0xffffff);}
   if(steelRoof){m.map=roof.map;m.color.set(0x668db2);}
   m.roughnessMap=maps.roughnessMap;m.normalMap=maps.normalMap;m.normalScale.setScalar(steelRoof?.8:.68);
   m.metalness=steelRoof?.42:0;m.roughness=1;
  }else if(name==='Line219'){m.color.set(0x2f7463);m.roughness=.79;m.metalness=0;}
  else if(name.startsWith('lvdi-')&&id==='Material #6'){lawn=o;metricUV(o,12,true);m.map=turf.map;m.color.set(0x82974f);m.roughness=1;m.metalness=0;}
  else if(/boli|玻璃/i.test(id)){m.metalness=.36;m.roughness=.18;m.envMapIntensity=1.9;m.color.set(m.map?0xffffff:0x305978);
   if(name==='mesh_44_1'){
    metricUV(o,6,false);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#adbfcb';ctx.fillRect(0,0,256,256);
    for(let y=0;y<256;y+=128)for(let x=0;x<256;x+=64){
     const gradient=ctx.createLinearGradient(x,y,x,y+128);
     gradient.addColorStop(0,'#233e51');gradient.addColorStop(.68,'#4c738a');gradient.addColorStop(.7,'#41617a');gradient.addColorStop(1,'#304962');
     ctx.fillStyle=gradient;ctx.fillRect(x+1,y+2,62,125);
    }
    m.map=new T.CanvasTexture(canvas);m.map.wrapS=m.map.wrapT=T.RepeatWrapping;m.map.colorSpace=T.SRGBColorSpace;m.map.channel=1;m.map.anisotropy=8;
   }}
  else if(/钢|金属|jinshu|buxiugang|gangjing/i.test(id)){m.metalness=.55;m.roughness=.41;}
  else if(/混凝土|默认墙|搅拌机/.test(id)){m.metalness=0;m.roughness=.86;}
  if(name.startsWith('sihong_ditu')){o.castShadow=false;m.roughness=1;m.metalness=0;}
 });
 landscape(root,lawn,rand);
 const sun=new T.DirectionalLight(0xffebce,3.45);
 sun.target.position.set(38,0,-141);sun.position.copy(sun.target.position).add(new T.Vector3(-440,570,295));
 sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);
 Object.assign(sun.shadow.camera,{left:-405,right:405,top:400,bottom:-400,near:120,far:1500});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.14;sun.shadow.bias=-.00012;sun.shadow.radius=2;
 sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
 const hemi=new T.HemisphereLight(0xd6e8ff,0x988470,1.19);
 const original=manager.scene.children.filter(o=>o.isLight);
 // Local task lights below the fabrication roof. Limit their range to the bay.
 const fixtures=new T.Group(),bar=new T.BoxGeometry(3.2,.12,.34);
 const diffuser=new T.MeshStandardMaterial({color:0xf4f6ff,emissive:0xfff1dd,emissiveIntensity:2.3});
 for(let x=74;x<244;x+=16)for(const z of [-203,-215,-228,-240]){
  const luminaire=new T.Mesh(bar,diffuser);luminaire.position.set(x,10.55,z);fixtures.add(luminaire);
 }
 for(const x of [76,107,138,169,200,231]){
  const light=new T.PointLight(0xfff2d9,238,26,2);
  light.position.set(x,9.7,-215);fixtures.add(light);
 }
 manager.scene.add(fixtures);
 manager.scene.add(sun,sun.target,hemi);
 const sky=new T.Mesh(new T.SphereGeometry(5500,48,24),new T.MeshBasicMaterial({map:manager.yardEnvironment.clone(),side:T.BackSide,fog:false,depthWrite:false}));
 sky.material.map.mapping=T.UVMapping;sky.material.map.needsUpdate=true;
 sky.renderOrder=-2;manager.scene.add(sky);
 const haze=new T.FogExp2(0xc4d6e1,.00039);
 let lastActive=false,previous='';
 manager.syncYardLighting=active=>{
  const mask=manager.yardModels.map(m=>Number(m.root.visible)).join('');
  if(active&&(!lastActive||mask!==previous))sun.shadow.needsUpdate=true;
  previous=mask;lastActive=active;
  for(const l of original)l.visible=!active;
  fixtures.visible=sky.visible=sun.visible=hemi.visible=active;
  manager.scene.environmentIntensity=active?.49:1.1;
  manager.scene.fog=active?haze:null;
 };
}
