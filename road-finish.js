import * as T from 'three/webgpu';

// Seamless aggregate, wheel polishing and chipped paint. All lengths are metres.
let shared;
function finishes(){
 if(shared)return shared;
 let seed=371;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 function texture(bytes,w,h,color=false){
  const map=new T.DataTexture(bytes,w,h);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=8;
  if(color)map.colorSpace=T.SRGBColorSpace;
  map.needsUpdate=true;return map;
 }
 const n=512,normal=new Uint8Array(n*n*4),paint=new Uint8Array(n*n*4);
 const grain=Float32Array.from({length:n*n},()=>rand());
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,k=i*4;
  const a=grain[i],b=grain[y*n+(x+1)%n],c=grain[((y+1)%n)*n+x];
  normal[k]=128+76*(b-a);normal[k+1]=128+76*(c-a);normal[k+2]=242;normal[k+3]=255;
  const chip=a*.44+b*.15+c*.15+grain[(y>>2)*n+(x>>2)]*.26;
  const wear=grain[(y>>4)*n+(x>>4)]*.58+grain[(y>>3)*n+(x>>3)]*.42;
  const v=chip<.27+Math.max(0,.39-wear)?65+40*a:166+54*a+26*wear;
  paint[k]=v;paint[k+1]=v;paint[k+2]=v*.96;paint[k+3]=255;
 }
 const detail=texture(normal,n,n);detail.channel=1;
 const w=2048,h=512;
 function asphalt(lanes){
  const color=new Uint8ClampedArray(w*h*4),rough=new Uint8ClampedArray(w*h*4);
  const streak=Float32Array.from({length:w},()=>rand()*5-2.5);
  for(let y=0;y<h;y++){
   const t=y*2*Math.PI/h;
   for(let x=0;x<w;x++){
    const k=4*(y*w+x),u=x*20/w;
    const lane=(u-(lanes===4?.42:1.7))/3.75;
    const offset=(lane-Math.floor(lane)-.5)*3.75;
    const delta=Math.abs(offset+.047*Math.sin(t+Math.floor(lane)))-.91;
    const track=lane>=0&&lane<lanes?Math.exp(-delta*delta*14):0;
    const grain=(rand()+rand()-1)*35;
    const v=75+grain+streak[x]+2.6*Math.sin(6*u+Math.sin(t))+1.7*Math.sin(t*2+u*3)-track*(12+2*Math.sin(t+u))-14*Math.max(0,1-u);
    color[k]=v;color[k+1]=v+3;color[k+2]=v+6;color[k+3]=255;
    rough[k+1]=220+grain*.7-65*track;rough[k+3]=255;
   }
  }
  return new T.MeshStandardMaterial({side:T.DoubleSide,map:texture(new Uint8Array(color.buffer),w,h,true),
   normalMap:detail,normalScale:new T.Vector2(.48,.48),roughnessMap:texture(new Uint8Array(rough.buffer),w,h),roughness:1,metalness:0});
 }
 shared={asphalt:asphalt(3),wide:asphalt(4),paint:new T.MeshStandardMaterial({side:T.DoubleSide,map:texture(paint,n,n,true),roughness:.73,metalness:0}),
 steel:new T.MeshStandardMaterial({color:0xabbac5,metalness:.42,roughness:.42,side:T.DoubleSide}),
 green:new T.MeshStandardMaterial({color:0x126b55,roughness:.59}),amber:new T.MeshStandardMaterial({color:0xffba37,emissive:0x5a2600})};
 return shared;
}

const key=p=>Math.round(p.x*100)+','+Math.round(p.z*100);
const cell=(p,x=0,z=0)=>(Math.floor(p.x/4)+x)+','+(Math.floor(p.z/4)+z);
function add(map,id,v){if(!map.has(id))map.set(id,[]);map.get(id).push(v);}
function near(map,p,fn){
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const list=map.get(cell(p,i,j));if(list)for(const q of list)fn(q);
 }
}
function furniture(group,edges,rails,materials){
 const profiles=[[-.158,0],[-.134,.012],[-.103,.077],[-.063,.077],[-.018,.008],[.018,.008],[.063,.077],[.103,.077],[.134,.012],[.158,0]];
 const points=[],faces=[],posts=[],blades=[],reflectors=[],feet=[];
 const up=new T.Vector3(0,1,0);
 function matrix(p,dir,w,h,d){
  return new T.Matrix4().makeBasis(dir,up,new T.Vector3().crossVectors(dir,up)).scale(new T.Vector3(w,h,d)).setPosition(p);
 }
 for(const e of edges){
  const {a,b,inward,median,approach}=e;
  const length=a.distanceTo(b);
  if(length<.1||length>12)continue;
  const direction=b.clone().sub(a).setY(0).normalize();
  if(!median){
   const base=points.length/3;
   for(const end of [a,b])for(const [dy,s] of profiles){
    const q=end.clone().addScaledVector(inward,(approach?.32:.74)+s);
    points.push(q.x,q.y+.74+dy,q.z);
   }
   for(let j=0;j<profiles.length-1;j++){
    const f=base+j,g=f+profiles.length;
    faces.push(f,g,g+1,f,g+1,f+1);
   }
  }
  const count=Math.max(1,Math.round(length/(median?1.02:2.5)));
  for(let k=0;k<count;k++){
   const q=a.clone().lerp(b,(k+.5)/count);
   if(median){
    const p=q.addScaledVector(inward,.285);
    let top=0;
    near(rails,p,({a,b,dx,dz,len2})=>{
     const u=T.MathUtils.clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/len2,0,1);
     if(Math.hypot(p.x-a.x-u*dx,p.z-a.z-u*dz)<.48)
      top=Math.max(top,a.y+(b.y-a.y)*u-p.y);
    });
    if(top<.55){top=.55;posts.push(matrix(p.clone().addScaledVector(up,.265),direction,.085,.57,.085));}
    p.y+=top;
    feet.push(matrix(p.clone().addScaledVector(up,.016),direction,.17,.045,.27));
    blades.push(matrix(p.clone().addScaledVector(up,.446),inward,.245,.86,.047));
   }else{
    const p=q.addScaledVector(inward,approach?.26:.68);
    posts.push(matrix(p.clone().addScaledVector(up,.47),direction,.105,.96,.13));
    reflectors.push(matrix(p.clone().addScaledVector(up,.934).addScaledVector(inward,.076),direction,.12,.065,.039));
   }
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(faces);geo.computeVertexNormals();
 const w=new T.Mesh(geo,materials.steel);w.name='双波形梁';group.add(w);
 function boxes(name,arr,mat){
  if(!arr.length)return;
  const batch=new T.InstancedMesh(new T.BoxGeometry(),mat,arr.length);
  arr.forEach((m,i)=>batch.setMatrixAt(i,m));batch.name=name;group.add(batch);
 }
 boxes('护栏立柱',posts,materials.steel);boxes('防眩板底座',feet,materials.steel);boxes('防眩板',blades,materials.green);boxes('轮廓标',reflectors,materials.amber);
}

export function installRoad(m,manager,bid){
 const mat=finishes(),attr=m.geometry.attributes,idx=m.fullIndex;
 const point=i=>new T.Vector3().fromBufferAttribute(attr.position,i);
 const batches=new Map(),rails=new Map(),grid=new Map(),edges=[];
 const extra=new T.Group();extra.name='道路附属';m.root.add(extra);
 const rows=m.rows.filter(r=>['道路铺装','铺装','道路标线'].includes(r.category));
 for(const row of m.rows)if(row.category==='护栏'){
  // Sample actual longitudinal edges so stations need not coincide with pavement vertices.
  const visited=new Set();
  for(let i=row.indexStart;i<row.indexStart+row.indexCount;i+=3)for(let k=0;k<3;k++){
   const a=point(idx[i+k]),b=point(idx[i+(k+1)%3]);
   if(Math.max(a.y,b.y)<row.bounds[1][1]-1.6)continue;
   if(a.z>b.z)continue;
   const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz;
   if(len2<.25||Math.abs(a.y-b.y)>.12*Math.sqrt(len2))continue;
   const id=key(a)+':'+key(b)+':'+a.y.toFixed(2);
   if(visited.has(id))continue;
   visited.add(id);
   const line={a,b,dx,dz,len2},cells=new Set(),steps=Math.ceil(Math.sqrt(len2)/3);
   for(let j=0;j<=steps;j++)cells.add(cell(a.clone().lerp(b,j/steps)));
   for(const c of cells)add(rails,c,line);
  }
 }
 for(const row of rows){
  const paint=row.category==='道路标线',approach=row.category==='道路铺装';
  const material=paint?mat.paint:(row.name.startsWith('原桥')||row.assembly==='steel120'?mat.wide:mat.asphalt);
  if(!batches.has(material))batches.set(material,{vertices:[],normals:[],ids:[],uv:[],uv1:[],indices:[],lookup:new Map()});
  const buffer=batches.get(material);
  const highest=new Map();
  if(!paint)for(let i=row.vertexStart;i<row.vertexStart+row.vertexCount;i++){
   const p=point(i),id=key(p);highest.set(id,Math.max(highest.get(id)??-Infinity,p.y));
  }
  for(let i=row.indexStart;i<row.indexStart+row.indexCount;i+=3){
   const tri=[];
   for(let j=0;j<3;j++){
    const source=idx[i+j],p=point(source);
    let n=buffer.lookup.get(source);
    if(n===undefined){
     n=buffer.ids.length;buffer.lookup.set(source,n);
     buffer.ids.push(attr._feature_id_0.getX(source));
     buffer.vertices.push(p.x,p.y,p.z);
     buffer.normals.push(attr.normal.getX(source),attr.normal.getY(source),attr.normal.getZ(source));
     buffer.uv.push(p.x/3.6,p.z/3.6);buffer.uv1.push(p.x/2.5,p.z/2.5);
    }
    buffer.indices.push(n);tri.push({p,n});
   }
   if(paint||Math.abs(attr.normal.getY(idx[i]))<.9||tri.some(t=>highest.get(key(t.p))-t.p.y>.04))continue;
   const lengths=tri.map(({p},j)=>p.distanceTo(tri[(j+1)%3].p));
   if(Math.max(...lengths)<13)continue;
   const short=lengths.indexOf(Math.min(...lengths));
   let {p:a}=tri[short],{p:b}=tri[(short+1)%3];
   if(a.z>b.z)[a,b]=[b,a];
   const dir=b.clone().sub(a).setY(0).normalize(),inward=new T.Vector3(dir.z,0,-dir.x);
   if(inward.dot(tri[(short+2)%3].p.clone().sub(a))<0)inward.negate();
   const edge={a,b,inward,approach};edges.push(edge);
   for(const p of [a,b])add(grid,cell(p),{p,edge});
  }
 }
 // The two inner edges face opposite ways, even along a skewed support line.
 for(const e of edges){
  e.median=false;
  for(const p of [e.a,e.b])near(grid,p,other=>{
   if(other.edge.inward.dot(e.inward)<-.8&&other.p.distanceTo(p)<3.8)e.median=true;
  });
 }
 // Cap triangles on clipped approaches have independent vertices. Transfer
 // transverse coordinates by plan position, including shared diagonal ends.
 const coords=new Map();
 for(const e of edges)for(const p of [e.a,e.b])coords.set(key(p),e.median?0:16.78);
 for(const [material,v] of batches){
  if(material!==mat.paint)for(let i=0;i<v.ids.length;i++){
   const p=new T.Vector3().fromArray(v.vertices,i*3),u=coords.get(key(p));
   v.uv[i*2]=(u??0)/20;v.uv[i*2+1]=p.z/9;
  }
  const g=new T.BufferGeometry();
  for(const [name,array,size] of [['position',v.vertices,3],['normal',v.normals,3],['uv',v.uv,2],['uv1',v.uv1,2],['_feature_id_0',v.ids,1]])g.setAttribute(name,new T.Float32BufferAttribute(array,size));
  g.setIndex(v.indices);
  const mesh=new T.Mesh(g,material);mesh.userData.asset=bid;mesh.name=material===mat.paint?'磨损标线':'沥青铺装';
  extra.add(mesh);manager.pickables.push(mesh);
 }
 furniture(extra,edges,rails,mat);
 m.road=extra;
 m.roadRows=new Set(rows);
 const view=edges.find(e=>!e.median&&!e.approach&&e.a.z>80)||edges[0];
 if(view)m.roadHeading=Math.atan2(view.a.x-view.b.x,view.a.z-view.b.z)+.12;
 if(view)m.roadView=view.a.clone().lerp(view.b,.5).addScaledVector(view.inward,7);
}

