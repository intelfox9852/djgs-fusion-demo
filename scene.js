const C=window.Cesium;
export class SceneManager{
 constructor(project,records,{onPick,onDevice,onLoading,onStatus}){Object.assign(this,{project,records,onPick,onDevice,onLoading,onStatus});this.byCode=new Map(records.map(r=>[r.code,r]));this.models={};this.promises={};this.yardModels=[];this.devices=[];this.module='portal';this.view='actual';this.selected=null;this.loadingCount=0;this.yardAnchor=[119.74796,32.21204];this.frames={};this.launchDistance=0;this.underground=false;this.stageState={};}
 async init(){
  C.Ion.defaultAccessToken='';this.viewer=new C.Viewer('globe',{baseLayer:false,baseLayerPicker:false,animation:false,timeline:false,geocoder:false,homeButton:false,sceneModePicker:false,navigationHelpButton:false,selectionIndicator:false,infoBox:false,fullscreenButton:false,requestRenderMode:true,maximumRenderTimeChange:Infinity,terrainProvider:new C.EllipsoidTerrainProvider(),contextOptions:{webgl:{preserveDrawingBuffer:true}}});
  const s=this.viewer.scene;s.backgroundColor=C.Color.fromCssColorString('#051020');s.globe.baseColor=C.Color.fromCssColorString('#0c233c');s.globe.enableLighting=false;s.globe.depthTestAgainstTerrain=false;s.postProcessStages.fxaa.enabled=true;s.screenSpaceCameraController.minimumZoomDistance=8;s.screenSpaceCameraController.maximumZoomDistance=24000000;this.viewer.cesiumWidget.creditContainer.style.opacity='.7';
  const provider=await C.TileMapServiceImageryProvider.fromUrl(C.buildModuleUrl('Assets/Textures/NaturalEarthII'));const layer=this.viewer.imageryLayers.addImageryProvider(provider);layer.brightness=.4;layer.contrast=1.3;layer.saturation=.25;
  this.viewer.scene.renderError.addEventListener((_,e)=>{console.error(e);this.onStatus('三维场景渲染异常：'+e.message)});
  for(const bid of ['wj','jhy']){const o=this.project.assets[bid].origin;const [lon,lat]=this.inverseGK(o.east,o.north);this.frames[bid]=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon,lat,0));}
  this.frames.yard=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(...this.yardAnchor,6));
  const origin=C.Matrix4.multiplyByPoint(this.frames.jhy,new C.Cartesian3(-100,-1100,0),new C.Cartesian3());this.frames.launch=C.Transforms.eastNorthUpToFixedFrame(origin);
  this.handler=new C.ScreenSpaceEventHandler(this.viewer.scene.canvas);this.handler.setInputAction(e=>this.pick(e.position),C.ScreenSpaceEventType.LEFT_CLICK);
  await this.loadBridge('wj');this.focus('portal',false);this.viewer.scene.requestRender();this.ready=true;return this;
 }
 inverseGK(E,N){
  // CGCS2000 3-degree CM120 geographic approximation. Local control-point
  // transformation is not supplied, so every scene labels this demo location.
  const a=6378137,e2=.0066943800229,k0=1,x=E-500000,y=N,M=y/k0,mu=M/(a*(1-e2/4-3*e2**2/64-5*e2**3/256)),e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
  const phi=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu)+(1097*e1**4/512)*Math.sin(8*mu),ep=e2/(1-e2),nn=a/Math.sqrt(1-e2*Math.sin(phi)**2),r=a*(1-e2)/(1-e2*Math.sin(phi)**2)**1.5,T=Math.tan(phi)**2,cc=ep*Math.cos(phi)**2,D=x/nn;
  const lat=phi-nn*Math.tan(phi)/r*(D**2/2-(5+3*T+10*cc-4*cc**2-9*ep)*D**4/24+(61+90*T+298*cc+45*T**2-252*ep-3*cc**2)*D**6/720),lon=(D-(1+2*T+cc)*D**3/6+(5-2*cc+28*T-3*cc**2+8*ep+24*T**2)*D**5/120)/Math.cos(phi);
  return[120+lon*180/Math.PI,lat*180/Math.PI];
 }
 async busy(label,fn){this.loadingCount++;this.onLoading(label);try{return await fn();}finally{this.loadingCount--;if(!this.loadingCount)this.onLoading(null);}}
 async model(url,frame,id){
  let runtimeUrl=url,release=null;
  if(url.endsWith('-components.glb')){
   if(!window.DecompressionStream)throw new Error('请使用支持DecompressionStream的新版Chrome或Edge打开演示');
   const response=await fetch(url+'.gz');if(!response.ok)throw new Error('模型资源加载失败：'+response.status);
   const blob=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).blob();runtimeUrl=URL.createObjectURL(new Blob([blob],{type:'model/gltf-binary'}));release=runtimeUrl;
  }
  const m=await C.Model.fromGltfAsync({url:runtimeUrl,modelMatrix:C.Matrix4.clone(frame),upAxis:C.Axis.Y,forwardAxis:C.Axis.X,shadows:C.ShadowMode.DISABLED,id,allowPicking:true,enableVerticalExaggeration:false});m.show=true;this.viewer.scene.primitives.add(m);this.viewer.scene.requestRender();if(!m.ready)await new Promise((resolve,reject)=>{m.readyEvent.addEventListener(resolve);m.errorEvent.addEventListener(reject)});if(release)URL.revokeObjectURL(release);return m;
 }
 async loadBridge(bid){
  if(this.models[bid])return this.models[bid];if(this.promises[bid])return this.promises[bid];
  this.promises[bid]=this.busy('正在载入'+this.project.assets[bid].name,async()=>{
   const [m,t]=await Promise.all([this.model('models/'+bid+'-components.glb',this.frames[bid],{asset:bid}),this.model('models/'+bid+'-terrain.glb',this.frames[bid],{asset:bid+'-terrain'})]);this.models[bid]=m;this.models[bid+'-terrain']=t;this.applyProgress();this.syncVisibility();return m;
  });return this.promises[bid];
 }
 local(frame,p){return C.Matrix4.multiplyByPoint(frame,new C.Cartesian3(p[0],-p[2],p[1]),new C.Cartesian3());}
 label(position,text,color='#71dfe8',code=null){return this.viewer.entities.add({position,label:{text,font:'15px Microsoft YaHei',fillColor:C.Color.fromCssColorString(color),outlineColor:C.Color.fromCssColorString('#041020'),outlineWidth:3,style:C.LabelStyle.FILL_AND_OUTLINE,pixelOffset:new C.Cartesian2(0,-20),distanceDisplayCondition:new C.DistanceDisplayCondition(0,6000),disableDepthTestDistance:Number.POSITIVE_INFINITY},properties:{code}});}
 box(frame,center,size,color,name){const e=this.viewer.entities.add({name,position:this.local(frame,center),orientation:C.Transforms.headingPitchRollQuaternion(this.local(frame,center),new C.HeadingPitchRoll(0,0,0)),box:{dimensions:new C.Cartesian3(...size),material:C.Color.fromCssColorString(color),outline:true,outlineColor:C.Color.fromCssColorString('#2b5770')}});return e;}
 async loadYard(){
  if(this.yardReady)return;if(this.yardPromise)return this.yardPromise;
  this.yardPromise=this.busy('正在布置1#智慧梁场',async()=>{
   const f=this.frames.yard;this.yardEntities=[];
   this.yardEntities.push(this.box(f,[0,-.5,0],[215,280,1],'#243e50','梁场演示地坪'));
   for(let i=0;i<4;i++)this.yardEntities.push(this.box(f,[-58+i*38,.12,0],[.8,245,.18],'#36596d','生产运输通道'));
   for(let i=0;i<6;i++)this.yardEntities.push(this.box(f,[0,.15,-17.5+i*7],[166,.9,.3],'#5d6c75','演示存梁台座'));
   for(let z of [-58,58]){
    this.yardEntities.push(this.box(f,[0,17,z],[183,4,4],'#2c769e','梁场门式起重机横梁'));
    for(let x of [-86,86])this.yardEntities.push(this.box(f,[x,8,z],[3,3,18],'#32779d','门机支腿'));
   }
   this.yardEntities.push(this.box(f,[0,5,-101],[175,35,10],'#274b60','生产车间演示体块'));
   this.yardEntities.push(this.box(f,[75,3,102],[30,22,6],'#336677','梁场管理区'));
   this.yardTitle=this.label(this.local(f,[0,25,-110]),'1# 智慧梁场 / 存梁待架区');this.yardEntities.push(this.yardTitle);
   const codes=this.project.yardCodes,active=codes.filter(code=>!this.stageState[code]||this.stageState[code].stage<7);
   await Promise.all(active.map(async code=>{const r=this.byCode.get(code);const p=r.yardPosition,mat=C.Matrix4.multiplyByTranslation(f,new C.Cartesian3(p[0],-p[2],p[1]),new C.Matrix4());const model=await this.model('models/yard-beam-'+r.yardModel+'.glb',mat,{code,asset:'yard'});model.code=code;model.lightColor=new C.Cartesian3(2,2,2);model.colorBlendMode=C.ColorBlendMode.MIX;model.colorBlendAmount=.4;model.color=C.Color.fromCssColorString('#b5c9d2');this.yardModels.push(model);if(r.alias==='Y-0231'){const label=this.label(this.local(f,[p[0],5,p[2]]),r.alias+' / 存梁待架','#80f3df',code);this.yardEntities.push(label);}}));
   this.yardReady=true;this.syncVisibility();this.viewer.scene.requestRender();
  });return this.yardPromise;
 }
 async loadLaunch(){
  if(this.models.launch)return;
  await this.busy('正在载入顶推演示钢桁梁',async()=>{this.models.launch=await this.model('models/launch-components.glb',this.frames.launch,{asset:'launch'});this.launchEntities=[];
   for(let x of [-60,-30,0,30,60,90]){this.launchEntities.push(this.box(this.frames.launch,[x,2,0],[4,44,4],'#355773','顶推支承演示台座'));this.launchEntities.push(this.box(this.frames.launch,[x,4.5,0],[4,44,1],'#4b95ad','顶推滑道'))}
   this.guideEntity=this.box(this.frames.launch,[62,7,0],[45,2,1],'#43b9d0','前导梁（流程示意）');this.launchEntities.push(this.guideEntity);this.syncVisibility();});
 }
 async setModule(module,view='actual'){
  const serial=(this.moduleSerial||0)+1;this.moduleSerial=serial;this.module=module;this.view=view;this.clearSelection();
  if(module==='yard'||module==='site')await this.loadYard();else if(module==='management')await this.loadBridge('jhy');else if(module==='launch')await this.loadLaunch();else if(module==='portal'||module==='fusion')await this.loadBridge('wj');
  if(serial!==this.moduleSerial)return;this.syncVisibility();this.applyProgress();this.showDevices(module==='site'? 'yard':null);this.focus(module);this.viewer.scene.requestRender();
 }
 syncVisibility(){
  for(const[key,m]of Object.entries(this.models)){m.show=(key==='wj'||key==='wj-terrain')&&['portal','fusion'].includes(this.module)||(key==='jhy'||key==='jhy-terrain')&&this.module==='management'||key==='launch'&&this.module==='launch';if(key.endsWith('terrain')&&this.underground)m.show=false;}
  for(const m of this.yardModels)m.show=['yard','site'].includes(this.module)&&this.stageState[m.code]?.stage!==7;
  for(const e of this.yardEntities||[])e.show=['yard','site'].includes(this.module);
  for(const e of this.launchEntities||[])e.show=this.module==='launch';
  this.viewer.scene.globe.show=!this.underground;
 }
 focus(module=this.module,animate=true){
  let center,range,pitch=-.57,heading=.2;
  if(['yard','site'].includes(module)){center=this.local(this.frames.yard,[0,5,0]);range=370;pitch=-.78;heading=.12;}
  else if(module==='launch'){center=this.local(this.frames.launch,[25,7,0]);range=200;pitch=-.4;heading=.5;}
  else if(module==='management'){const beams=this.records.filter(r=>r.asset==='jhy'&&r.category==='箱梁'&&r.spanIndex<2),p=[0,0,0];for(const r of beams)for(let i=0;i<3;i++)p[i]+=r.center[i]/beams.length;center=this.local(this.frames.jhy,p);range=240;pitch=-.47;heading=-.6;}
  else{const bid='wj',a=this.project.assets[bid],p=a.bounds[0].map((v,i)=>(v+a.bounds[1][i])/2);p[1]=10;center=this.local(this.frames[bid],p);range=2600;heading=-.5;}
  this.currentFocus={center,range,pitch,heading};this.viewer.camera.flyToBoundingSphere(new C.BoundingSphere(center,1),{offset:new C.HeadingPitchRange(heading,pitch,range),duration:animate?1.2:0});
 }
 earth(){const p=C.Cartographic.fromCartesian(this.currentFocus.center);this.viewer.camera.flyTo({destination:C.Cartesian3.fromRadians(p.longitude,p.latitude,14000000),duration:1.5});}
 setUnderground(){this.underground=!this.underground;this.syncVisibility();this.viewer.scene.requestRender();return this.underground;}
 updateState(state){this.stageState=state.beams;this.applyProgress();this.syncVisibility();this.viewer.scene.requestRender();}
 applyProgress(){
  const m=this.models.jhy;if(!m?.ready)return;
  const table=m.featureTables?.[0];if(table){for(const r of this.records){if(r.asset!=='jhy'||r.category!=='箱梁')continue;const b=this.stageState[r.code];if(b)table.getFeature(r.featureId).setProperty('done',b.stage===7?1:0);}}
  if(this.view==='compare')m.style=new C.Cesium3DTileStyle({color:{conditions:[["${late} === 1","color('#ff6678', 1)"],["true","color('#38dba0', .95)"]]}});
  else if(this.view==='planned')m.style=new C.Cesium3DTileStyle({color:"color('#51c6e8', .7)"});
  else m.style=new C.Cesium3DTileStyle({color:{conditions:[["${done} === 1","color('#2c99ff', 1)"],["true","color('#a7c4dd', .13)"]]}});
  this.viewer.scene.requestRender();
 }
 setProgressView(view){this.view=view;this.applyProgress();}
 clearSelection(){if(this.selected){this.selected.feature.color=this.selected.color;this.selected=null;}for(const m of this.yardModels)if(m._selected){m.color=C.Color.fromCssColorString('#b5c9d2');m._selected=false;}}
 selectCode(code,focus=true){
  const r=this.byCode.get(code);if(!r)return;this.clearSelection();
  const yard=this.yardModels.find(m=>m.code===code&&m.show);
  if(yard){yard.color=C.Color.fromCssColorString('#56e5cb');yard._selected=true;if(focus){const p=r.yardPosition;this.viewer.camera.flyToBoundingSphere(new C.BoundingSphere(this.local(this.frames.yard,[p[0],3,p[2]]),1),{offset:new C.HeadingPitchRange(.15,-.55,90),duration:.7});}}
  else{const model=this.models[r.asset],feature=model?.featureTables?.[0]?.getFeature(r.featureId);if(feature){this.selected={feature,color:C.Color.clone(feature.color)};feature.color=C.Color.fromCssColorString('#4ce5d5');}if(focus&&r.center&&this.frames[r.asset])this.viewer.camera.flyToBoundingSphere(new C.BoundingSphere(this.local(this.frames[r.asset],r.center),1),{offset:new C.HeadingPitchRange(.2,-.55,r.category==='箱梁'?85:65),duration:.8});}
  this.viewer.scene.requestRender();
 }
 pick(position){
  const p=this.viewer.scene.pick(position);if(!p)return;
  if(p.id?.properties?.deviceId){this.onDevice(p.id.properties.deviceId.getValue());return;}
  const direct=p.id?.code||p.primitive?.id?.code||p.id?.properties?.code?.getValue();const code=direct||p.getProperty?.('code');if(code&&this.byCode.has(code)){this.selectCode(code,false);this.onPick(code);}
 }
 showDevices(where,record=null){
  for(const e of this.devices)this.viewer.entities.remove(e);this.devices=[];if(!where)return;
  const frame=where==='yard'?this.frames.yard:this.frames[record?.asset||'jhy'],origin=where==='yard'?[0,0,0]:record.center;
  const places=where==='yard'?[[85,16,50],[-65,16,-60],[70,3,95]]:[[origin[0]+25,origin[1]+8,origin[2]+15],[origin[0]-25,origin[1]+8,origin[2]-15]];
  places.forEach((p,i)=>{const deviceId=(where==='yard'?'CAM-YARD-':'CAM-SITE-')+(i+1);const text=i===2?'考勤闸机':'监控 '+String(i+1).padStart(2,'0');const e=this.viewer.entities.add({position:this.local(frame,p),point:{pixelSize:14,color:C.Color.fromCssColorString(i===2?'#5bdcaa':'#44ccea'),outlineColor:C.Color.fromCssColorString('#ffffff'),outlineWidth:2,disableDepthTestDistance:Number.POSITIVE_INFINITY},label:{text,font:'15px Microsoft YaHei',pixelOffset:new C.Cartesian2(0,-24),fillColor:C.Color.fromCssColorString('#9beaff'),outlineWidth:3,style:C.LabelStyle.FILL_AND_OUTLINE,outlineColor:C.Color.fromCssColorString('#051526'),disableDepthTestDistance:Number.POSITIVE_INFINITY},properties:{deviceId}});this.devices.push(e);});this.viewer.scene.requestRender();
 }
 startLaunchDistance(distance){this.launchDistance=distance;const m=this.models.launch;if(m)m.modelMatrix=C.Matrix4.multiplyByTranslation(this.frames.launch,new C.Cartesian3(distance,0,0),new C.Matrix4());if(this.guideEntity)this.guideEntity.position=this.local(this.frames.launch,[62+distance,7,0]);this.viewer.scene.requestRender();}
 capture(){return this.viewer.scene.canvas.captureStream(15);}
 getModelFeatures(asset){return this.models[asset]?.featureTables?.[0];}
}
