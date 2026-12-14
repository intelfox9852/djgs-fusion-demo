import * as T from 'three/webgpu';

// Shape follows the supplied photograph; sizes are presentation parameters,
// aligned to the existing demonstration truss rather than construction values.
export function createLaunchGuide(){
 const group=new T.Group();group.name='红色变高度桁架式导梁（流程演示）';
 const bottomY=4.12,startX=39.8,length=45,x=[0,7.5,15,22.5,30,37.5,45],topX=[-5.6,7.5,15,22.5,30,37.5,45],height=[11.3,8.4,7.3,7.3,7.1,4.4,.9],pairs=[[-19.1375,-.9375],[.9375,19.1375]];
 const geometry=new T.BoxGeometry(1,1,1),material=new T.MeshStandardMaterial({color:'#d84c43',roughness:.64,metalness:.22}),endMaterial=new T.MeshStandardMaterial({color:'#b93330',roughness:.68,metalness:.2}),axis=new T.Vector3(0,1,0);
 const nodes=[],members=[];
 const node=(id,p)=>{const n={id,point:p};nodes.push(n);return n;};
 const member=(a,b,width,role,depth=width)=>{
  const start=new T.Vector3(...a.point),end=new T.Vector3(...b.point),delta=end.clone().sub(start),mesh=new T.Mesh(geometry,material);
  mesh.position.copy(start).add(end).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(axis,delta.clone().normalize());mesh.scale.set(width,delta.length(),depth);mesh.name=role;mesh.userData.guideMember={from:a.id,to:b.id,role};group.add(mesh);members.push({from:a.id,to:b.id,role,length:delta.length()});return mesh;
 };
 pairs.forEach((pair,carriageway)=>{
  const planes=pair.map((z,plane)=>{
   const lower=x.map((value,i)=>node(`${carriageway}-${plane}-L${i}`,[startX+value,bottomY,z]));
   const upper=topX.map((value,i)=>node(`${carriageway}-${plane}-U${i}`,[startX+value,bottomY+height[i],z]));
   for(let i=0;i<x.length;i++){
    member(lower[i],upper[i],.32,'导梁竖腹杆 / 连接端斜杆');
    if(i<x.length-1){member(lower[i],lower[i+1],.52,'导梁下弦',.64);member(upper[i],upper[i+1],.48,'导梁上弦',.6);member(i%2?upper[i]:lower[i],i%2?lower[i+1]:upper[i+1],.28,'导梁斜腹杆');}
   }
   return {lower,upper};
  });
  for(let i=0;i<x.length;i++){
   member(planes[0].lower[i],planes[1].lower[i],.34,'导梁下平联横梁');
   member(planes[0].upper[i],planes[1].upper[i],.3,'导梁上平联横梁');
   if(i<x.length-1){member(planes[0].lower[i],planes[1].lower[i+1],.2,'导梁下平联交叉撑');member(planes[1].lower[i],planes[0].lower[i+1],.2,'导梁下平联交叉撑');member(planes[0].upper[i],planes[1].upper[i+1],.18,'导梁上平联交叉撑');member(planes[1].upper[i],planes[0].upper[i+1],.18,'导梁上平联交叉撑');}
  }
  const shoe=new T.Mesh(geometry,endMaterial);shoe.position.set(startX+length-.5,bottomY-.15,(pair[0]+pair[1])/2);shoe.scale.set(2,.45,pair[1]-pair[0]+.8);shoe.name='导梁前端滑靴（示意）';group.add(shoe);
 });
 group.userData.guide={source:'演示平台修改.docx内现场参考照片',geometryStatus:'照片形态参考；尺寸为流程演示参数，非施工图值',length_m:length,carriageways:2,trussPlanes:4,baseY:bottomY,startX,nodes,members,attachment:{lowerX:startX,upperX:startX+topX[0]}};
 return group;
}
