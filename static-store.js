/* GitHub Pages adapter: same component identities, browser-local demo records. */
const originalFetch=window.fetch.bind(window),DB_NAME='djgs-fusion-demo-v1',STORE='demo',KEY='state';
let databasePromise,seedPromise,componentPromise,queue=Promise.resolve();
const time=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date());
const uid=prefix=>prefix+Date.now()+'-'+Math.random().toString(16).slice(2,8);
function database(){if(!databasePromise)databasePromise=new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error('浏览器演示库不可用，请允许本站本地存储'));});return databasePromise;}
async function read(){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(KEY);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function write(value){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,KEY);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
async function seed(){if(!seedPromise)seedPromise=originalFetch(new URL('data/initial-state.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('初始演示数据加载失败');return r.json()});return structuredClone(await seedPromise);}
async function components(){return componentPromise||=originalFetch(new URL('data/components.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('构件编码表加载失败');return r.json();}).then(rows=>new Map(rows.map(r=>[r.code,r])));}
async function load(){let state=await read();if(!state){state=await seed();await write(state);}state.serverTime=time();state.database='当前浏览器演示台账';return state;}
function event(s,kind,code,text){s.sequence=(s.sequence||Math.max(0,...s.events.map(e=>e.id)))+1;s.events.unshift({id:s.sequence,kind,code,text,time:time()});s.events=s.events.slice(0,80);}
async function mutate(route,data){const s=await load(),code=data.code||'',b=s.beams[code];
 if(route==='reset'){const fresh=await seed();await write(fresh);return fresh;}
 if(route==='beam/advance'){
  if(!b)throw Error('未找到梁片编码');const i=b.stage+1;if(i>6)throw Error('存梁待架，需通过报验后登记架设');b.stage=i;b.status=i===6?'存梁待架':b.timeline[i].label+'完成';Object.assign(b.timeline[i],{complete:true,time:time(),crew:['钢筋一班','模板二班','混凝土一班','预应力班组','压浆班组','养护班组','移梁班组'][i]});event(s,'工序完成',code,b.timeline[i].label+'完成，当前浏览器台账已同步');
 }else if(route==='beam/release'){
  if(!b||b.stage!==6)throw Error('仅完成存梁工序的梁片可报验');b.qualityReleased=true;event(s,'架设报验',code,'演示报验通过，可登记现场架设');
 }else if(route==='beam/install'){
  if(!b||b.stage!==6||!b.qualityReleased)throw Error('请先完成全部工序和架设报验');b.stage=7;b.status='已架设';Object.assign(b.timeline[7],{complete:true,time:time(),crew:data.crew||'架梁班组'});event(s,'架设完成',code,'架设时间已回填梁场时间轴，建管模型同步完成');
 }else if(route==='inspection'){
  const component=(await components()).get(code);if(!component)throw Error('未找到对应的模型构件编码');s.inspections.push({id:uid('INSP-'),kind:data.kind||'质量巡检',code,component:component.name,issue:String(data.issue||'现场发现待处理问题').slice(0,500),status:'待整改',stage:0,assignee:data.assignee||'王工',form:data.form||{},trace:[{step:'发现',time:time(),person:'巡检员 李健',detail:String(data.issue||'现场发现待处理问题').slice(0,500)}],dataMode:'浏览器本地演示记录'});event(s,'巡检发现',code,data.issue||'已创建巡检问题');
 }else if(route==='inspection/advance'){
  const item=s.inspections.find(i=>i.id===data.id);if(!item||item.stage>=3)throw Error('记录不存在或已闭环');item.stage++;const label=['发现','整改','复查','闭环'][item.stage];item.status=['待整改','待复查','待闭环','已闭环'][item.stage];item.trace.push({step:label,time:time(),person:['李健','施工班组 王强','监理 张工','负责人 李健'][item.stage],detail:data.detail||['','完成整改并提交','复查通过','归档闭环'][item.stage]});event(s,'巡检'+label,item.code,item.kind+'：'+label);
 }else if(route==='alarm'){
  const a={id:uid('AL-'),code,type:data.type||'轴向偏差',value:data.value,threshold:data.threshold,unit:data.unit||'mm',time:time(),status:'待处置',dataMode:'仿真告警'};s.alarms.unshift(a);s.alarms=s.alarms.slice(0,80);event(s,'监测告警',code,a.type+'超限，已进入当前浏览器演示台账');
 }else if(route==='alarm/ack'){
  const a=s.alarms.find(a=>a.id===data.id);if(!a)throw Error('告警记录不存在');a.status='已处置';a.resolvedAt=time();event(s,'告警处置',a.code,'已确认并完成演示处置');
 }else throw Error('未知演示操作');
 s.serverTime=time();await write(s);return s;
}
window.fetch=async(input,options={})=>{
 const u=new URL(typeof input==='string'?input:input.url,location.href);if(u.origin!==location.origin||!u.pathname.startsWith('/api/'))return originalFetch(input,options);
 try{const route=u.pathname.slice(5),method=options.method||input.method||'GET';let data;if(method.toUpperCase()==='POST'){
  const payload=JSON.parse(options.body||'{}');const work=queue.catch(()=>{}).then(()=>mutate(route,payload));queue=work;data=await work;
 }else if(route==='state')data=await load();else if(route==='health')data={service:'djgs-fusion-demo-static',storage:'当前浏览器IndexedDB',version:'v1.6.0'};else throw Error('未知接口');return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}});
 }catch(e){return new Response(JSON.stringify({error:e.message}),{status:400,headers:{'Content-Type':'application/json'}});}
};
window.djgsStaticStore={load,reset:()=>mutate('reset',{}),databaseName:DB_NAME};
document.querySelectorAll('.sim-badge').forEach(e=>e.textContent='GitHub 演示');
