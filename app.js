import {comparisonSummary,inspectionIcon} from './management-experience.js?v=1.6.1';
import {sitePanel,showSiteDevice,closeSiteModal} from './site-experience.js?v=1.6.5';
import {packedJSON,registry} from './static-store.js?v=1.6.5';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),num=n=>Number(n).toLocaleString('zh-CN');
const steps=[
 ['portal','工程总览','桥梁与沿线地形'],
 ['yard','智慧梁场','生产工序与存梁台账'],
 ['site','智慧工地','视频、人员与环境'],
 ['management','数字建管','工程进度、质量与安全'],
 ['launch','顶推监测','轴向偏差、高程与应力'],
 ['fusion','数据融合中心','构件编码与业务记录']
];
const stageNames=['钢筋绑扎','模板','浇筑','张拉','压浆','养护','存梁','架设'];
let project,records,byCode,byAlias,state,scene,module='portal',sub='actual',selectedCode=null,selectedStep=0,guide=0,fusionTab=0,siteSection='DJ-DY2',modalStream,toastTimer,lastEvent=0;
const monitoring={running:false,t:0,distance:0,forced:false,forceUntil:0,alerted:new Set(),values:{axial:[],elevation:[],stress:[]},thresholds:{axial:10,elevation:8,stress:180},selected:'钢桁梁轴向偏差',timer:null};
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4000);}
function error(e){console.error(e);toast(e.message||'操作未完成，请重试');}
function showModal(title,body){closeSiteModal();if(modalStream){modalStream.getTracks().forEach(t=>t.stop());modalStream=null;}$('modalTitle').textContent=title;$('modalBody').innerHTML=body;$('modal').hidden=false;$('modalBody').scrollTop=0;$('modalBody').parentElement.scrollTop=0;}
function closeModal(){closeSiteModal();if(modalStream){modalStream.getTracks().forEach(t=>t.stop());modalStream=null;}$('modal').hidden=true;$('modalBody').replaceChildren();}
async function post(route,data={}){const r=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}),next=await r.json();if(!r.ok)throw Error(next.error||'操作失败');state=next;lastEvent=state.events[0]?.id||0;scene?.updateState(state);render();return next;}
function stats(){const beams=Object.values(state.beams),installed=beams.filter(b=>b.stage===7).length,stored=beams.filter(b=>b.stage===6).length;return{installed,stored,issues:state.inspections.length,closed:state.inspections.filter(i=>i.stage===3).length,alarms:state.alarms.filter(a=>a.status!=='已处置').length};}
function render(){
 $('content').innerHTML=module==='portal'?portal():module==='yard'?yard():module==='site'?site():module==='management'?management():module==='launch'?launch():fusion();
 for(const b of document.querySelectorAll('[data-module]'))b.classList.toggle('active',b.dataset.module===module);
 $('bridgeSwitch').hidden=module!=='portal';$('bridgeSelect').value=activeBridge;
 $('sceneLabel').textContent=({portal:project.assets[activeBridge].name+' / 全桥模型与卫片',yard:'1#智慧梁场 / 存梁与生产追溯',site:siteSection+'标 / 工点物联设备',management:'京杭运河桥梁 / 构件进度与质量',launch:'京杭运河大桥 / 钢桁梁顶推',fusion:'全线工程数据'})[module];
 $('chartDock').hidden=module!=='launch';if(module==='launch')renderCharts();
 if(selectedCode&&['portal','yard','site','management'].includes(module))renderInspector();else $('inspector').hidden=true;
 renderGuide();
 document.body.dataset.area=module;
}
function eventText(text){
 return ({
  'GitHub演示初始数据，当前浏览器本地保存':'构件台账已建立',
  '演示报验通过，可登记现场架设':'报验通过，可登记现场架设',
  '已确认并完成演示处置':'已确认并完成处置'
 })[text]||String(text).replace('已进入当前浏览器演示台账','已记入告警台账');
}
function portal(){
 const s=stats(),asset=project.assets[activeBridge];
 return `<div class="portal">
  <section class="panel"><div class="eyebrow">PROJECT OVERVIEW</div>
  <h2 class="portal-title">工程概况</h2>
  <div class="headline-num">${num(project.statistics.codedComponents)}</div>
  <small>全线已编码构件</small>
  <div class="divider"></div>
  <div class="section-heading">${esc(asset.name)}</div>
  <div class="asset-summary">
    <div><span>桥梁构件</span><b>${num(asset.features)} 件</b></div>
    <div><span>管理范围</span><b>4 座桥梁</b></div>
    <div><span>生产场区</span><b>1# 智慧梁场</b></div>
  </div>
  <button class="primary large" data-module="yard" style="margin-top:22px">查看存梁台账　→</button>
  </section>
  <div class="kpi-strip">
    <div class="panel"><strong>${project.statistics.installedSpans}</strong><span>已架设孔数</span></div>
    <div class="panel"><strong>${s.stored}</strong><span>存梁待架 / 片</span></div>
    <div class="panel"><strong>${s.closed}/${s.issues}</strong><span>已闭环 / 巡检总数</span></div>
  </div>
  <div class="portal-right">
   <section class="panel"><div class="section-heading">业务动态</div>
   ${state.events.slice(0,3).map(e=>`<div class="activity"><div>${esc(eventText(e.text))}<small>${esc(e.time)}</small></div></div>`).join('')}
   <button class="link-button" data-module="fusion">查看数据融合中心　→</button></section>
   <section class="panel"><div class="section-heading">预警与处置</div>
   <div class="focus-title ${s.alarms?'has-alert':''}">${String(s.alarms).padStart(2,'0')}</div>
   <p>待处置告警</p><button class="link-button" data-action="alarmList">查看告警台账　→</button>
   </section>
  </div></div>`;
}
function sidebar(title,english,body){return`<section class="panel sidebar"><div class="panel-head"><h2>${title}</h2><small>${english}</small></div>${body}</section>`;}
function beamRows(rows){return rows.map(r=>`<button class="beam-row" data-code="${r.code}"><div><strong>${esc(r.alias)}</strong><small>${esc(r.sourceUnit)}</small></div><span>${state.beams[r.code]?.status||'待生产'}</span></button>`).join('');}
function yard(){const s=stats(),rows=project.yardCodes.map(c=>byCode.get(c)).filter(r=>state.beams[r.code]?.stage!==7);return sidebar('1#智慧梁场','SMART BEAM YARD',`<div class="side-section"><span class="badge green">${s.stored}片存梁待架</span><h3 style="line-height:1.7;margin:12px 0">${esc(project.yardName)}</h3><div class="metric-grid"><div class="metric"><small>已架设梁片</small><strong>${s.installed}</strong></div><div class="metric"><small>存梁待架</small><strong>${s.stored}</strong></div></div></div><div class="side-section"><div class="section-heading">按统一编码选择梁片</div>${beamRows(rows)}</div>`);}
function site(){return sitePanel(siteSection,project.sections); }
const managementNav=[['工程原貌','appearance'],['计划进度','planned'],['实际进度','actual'],['进度对比','compare'],['质量报验','quality'],['质量巡检','inspection'],['安全巡检','safety']];
function management(){const summary=comparisonSummary(records);const s=stats(),cap=records.find(r=>r.asset==='jhy'&&r.category==='承台'),reps=['Y-0229','Y-0230','Y-0231'].map(a=>byAlias.get(a));return sidebar('数字建管','DIGITAL MANAGEMENT',`<div class="nav-tree"><div class="section-heading" style="padding:10px 14px">进度管理</div>${managementNav.slice(0,4).map(([label,key])=>`<button class="sub ${sub===key?'active':''}" data-sub="${key}">${label}</button>`).join('')}<div class="section-heading" style="padding:15px 14px 8px">质量管理</div>${managementNav.slice(4,6).map(([label,key])=>`<button class="sub ${sub===key?'active':''}" data-sub="${key}">${label}</button>`).join('')}<div class="section-heading" style="padding:15px 14px 8px">安全管理</div><button class="sub ${sub==='safety'?'active':''}" data-sub="safety">安全巡检</button></div><div class="side-section">${sub==='compare'?`<div class="section-heading">墩柱进度对比</div><div class="progress-ranges"><button data-progress-range="129,140"><i style="background:#38dba0"></i><span><strong>129#—140# 提前完成</strong><small>${summary.ahead.components}个墩柱构件 / 绿色</small></span></button><button data-progress-range="110,128"><i style="background:#ffd04b"></i><span><strong>110#—128# 滞后完成</strong><small>${summary.late.components}个墩柱构件 / 黄色</small></span></button><button data-progress-range="1,109"><i style="background:#2c99ff"></i><span><strong>其余墩柱 正常完成</strong><small>${summary.normal.components}个墩柱构件 / 蓝色</small></span></button></div>`:`<span class="badge">全部下部结构完成</span>`}${['inspection','safety','quality'].includes(sub)?inspectionList():''}<div class="metric-grid"><div class="metric"><small>已架设孔数</small><strong>2</strong></div><div class="metric"><small>已架设梁片</small><strong>${s.installed}</strong></div></div><div class="section-heading">构件定位</div>${beamRows(reps)}<button class="beam-row" data-code="${cap.code}"><div><strong>承台构件</strong><small>${esc(cap.name)}</small></div><span>质检档案</span></button></div><div class="side-note">同一梁片在梁场与建管模块共用同一构件编码，架设记录自动补入工序时间轴。</div>`)+`<div class="legend ${sub==='compare'?'progress-legend':''}">${sub==='appearance'?'<span>工程原貌</span>':sub==='planned'?'<span>计划进度</span>':sub==='compare'?'<span><i class="green"></i>提前完成</span><span><i class="yellow"></i>滞后完成</span><span><i class="blue"></i>正常完成</span>':'<span><i class="blue"></i>已完工</span><span><i class="gray"></i>未开工 / 半透明</span>'}</div>`;}
const monitoringTree=[['轴向偏差监测',['导梁轴向偏差','钢桁梁轴向偏差']],['高程偏差监测',['导梁顶高程偏差','滑道顶高程偏差','支点顶高程偏差']],['应力监测',['主桁应力']]];
function launch(){const alarms=state.alarms.filter(a=>a.status!=='已处置');return sidebar('顶推监测','INCREMENTAL LAUNCHING',`<div class="nav-tree">${monitoringTree.map(([name,children])=>`<div class="section-heading" style="padding:12px">${name}</div>${children.map(c=>`<button class="sub ${c===monitoring.selected?'active':''}" data-monitor="${c}">${c}</button>`).join('')}`).join('')}</div><div class="side-section"><span class="badge amber">顶推工况推演</span><div class="meter-row"><div class="caption"><span>顶推进给</span><span id="launchDistance">${monitoring.distance.toFixed(1)} m</span></div><div class="progress-bar"><span id="launchProgress" style="width:${monitoring.distance/60*100}%"></span></div></div><div class="focus-controls"><button class="primary" data-action="launchStart">${monitoring.running?'暂停顶推':'启动顶推'}</button><button data-action="forceAlarm" ${monitoring.running?'':'disabled'}>告警测试</button><button data-action="launchReset">复位</button></div>${alarms.length?`<div class="alarm-panel"><strong>${alarms.length}条待处置告警</strong><p>${esc(alarms[0].type)} ${Number(alarms[0].value).toFixed(2)}${esc(alarms[0].unit)}</p><button class="link-button" data-action="alarmList">查看并处置</button></div>`:''}</div>`);}
function fusion(){const s=stats(),cards=[['物联传感','6','工况计算','1s','1'],['视频','2','录像 / 视频流','按源帧率','1'],['业务系统','3','REST / JSON','事件触发','3'],['人工填报',String(s.issues),'统一表单 / API','提交即更新','2']];return`<section class="fusion"><div class="fusion-heading"><div><div class="eyebrow">ONE COMPONENT / ONE IDENTITY</div><h2 style="margin-top:10px">多源数据，同码归集</h2><p>从三维底座到业务记录，一次采集、多处复用</p></div><span class="badge">四类数据源</span></div><div class="source-grid">${cards.map(([label,count,protocol,frequency,systems],i)=>`<button class="source-card" data-source="${i}"><h3>${label}</h3><strong>${count}<small style="display:inline;margin-left:8px">${['项','个机位','类','条记录'][i]}</small></strong><p>数据方式　${protocol}<br>更新频率：${frequency}</p><small>关联模块　${systems}个</small></button>`).join('')}</div><div class="fusion-tabs">${['图形底层统一','编码统一','数据统一','业务链贯通'].map((label,i)=>`<button class="${fusionTab===i?'active':''}" data-fusion="${i}"><strong>${label}</strong><small>${['统一三维场景','项目—标段—分项—构件','统一字段与构件台账','设计—生产—施工—验收'][i]}</small></button>`).join('')}</div><div class="fusion-body">${fusionBody()}</div></section>`;}
function fusionBody(){const b=state.beams[byAlias.get('Y-0231').code];if(fusionTab===0)return`<h3>业务切换，三维底座保持一致</h3><p>切换业务模块时，模型、构件编码和档案保持关联。</p><div class="flow-chain"><div><strong>门户</strong><small>四座桥梁模型</small></div><div><strong>梁场 / 工地</strong><small>存梁位置与设备机位</small></div><div><strong>数字建管</strong><small>构件级进度、质量与安全</small></div><div><strong>顶推监测</strong><small>三维进给与监测曲线联动</small></div></div><button data-action="showBinding">查看模型切分与编码结果</button>`;
 if(fusionTab===1)return`<h3>一物一码，贯穿完整生命周期</h3><p>以构件编码作为主键，消除系统间同名不同码、同码不同物的问题。Y-0231在模型、梁场档案和建管台账中指向同一个构件。</p><div class="code-tree">DJGS / 项目<br>　DJ-DY2 / 标段<br>　　JHY-BL / 桥梁上部箱梁分项<br>　　　00021 / 构件序号</div><div class="code-box">${b.code}</div><div class="inline-search"><input id="fusionSearch" placeholder="输入梁号或完整构件编码" value="Y-0231"><button class="primary" data-action="searchCode">查询档案</button><button data-action="exportCodes">导出编码表</button></div>`;
 if(fusionTab===2)return`<h3>同一构件台账，保存每一次业务变化</h3><p>按构件编码汇总工序、巡检与告警记录，按时间倒序排列。</p><div class="source-log table-wrap"><table><thead><tr><th>时间</th><th>数据类型</th><th>构件编码</th><th>统一事件</th></tr></thead><tbody>${state.events.slice(0,12).map(e=>`<tr><td>${e.time}</td><td>${esc(e.kind)}</td><td><code>${esc(e.code)}</code></td><td>${esc(eventText(e.text))}</td></tr>`).join('')}</tbody></table></div><div class="actions"><button data-action="exportState">导出统一台账JSON</button><button data-action="sourceMapping">查看字段映射</button></div>`;
 return`<h3>从设计交付到建管验收，业务链真正贯通</h3><div class="flow-chain"><div><strong>设计交付</strong><small>独立构件与统一编码</small></div><div><strong>工厂生产</strong><small>${b.alias}：${b.status}</small></div><div><strong>现场施工</strong><small>巡检记录与整改闭环</small></div><div><strong>建管验收</strong><small>进度与工序时间自动归集</small></div></div><p>梁场完成一道工序，统一档案立即更新；现场巡检问题按编码归档；顶推超限进入同一事件台账。已架设梁片可在建管场景中查看自动补齐的架设时间。</p><div class="actions"><button data-action="fusionYard">查看Y-0231生产档案</button><button data-action="fusionBuilt">查看Y-0229架设记录</button><button data-action="alarmList">查看跨系统告警</button></div>`;}
async function changeModule(next,options={}){
 module=next;sub=options.sub||'actual';selectedCode=options.code||null;selectedStep=0;
 guide=Math.max(0,steps.findIndex(s=>s[0]===next));
 $('guideMenu').hidden=true;
 render();
 return activateScene();
}
function selectComponent(code,focus=false){
 if(!byCode.has(code))return;
 selectedCode=code;selectedStep=0;
 if(sceneActive)scene.selectCode(code,focus);
 renderInspector();
}
function renderInspector(){const r=byCode.get(selectedCode);if(!r)return;$('inspector').hidden=false;const b=state.beams[r.code];$('inspector').innerHTML=`<div class="panel-head"><h2>${b?'构件全生命周期':'构件数字档案'}</h2><button class="close-panel" data-action="closeInspector" aria-label="关闭构件档案">×</button></div><div class="body">${b?beamInspector(r,b):componentInspector(r)}</div>`;if(b){const entry=document.createElement('div');entry.className='beam-inspection-entry';entry.innerHTML='<h3 style="margin-top:22px">质量与安全巡检</h3><div class="actions"><button data-action="newInspection">新增巡检</button></div>'+state.inspections.filter(i=>i.code===r.code).map(i=>`<button class="link-button" data-inspection="${esc(i.id)}">${esc(i.kind)} / ${esc(i.status)}</button>`).join('');$('inspector').querySelector('.body').append(entry);}if(b&&['Y-0229','Y-0230','Y-0231'].includes(b.alias)){const button=document.createElement('button');button.dataset.action='downloadModel';button.textContent='独立构件GLB';$('inspector').querySelector('.actions').append(button);}if(selectedStep>0)requestAnimationFrame(()=>$('inspector').querySelector('.step-detail')?.scrollIntoView({block:'nearest'}));}
function beamInspector(r,b){const t=b.timeline[selectedStep],measure=t.measurements;return`<span class="badge ${b.stage===7?'green':'amber'}">${esc(b.status)}</span><h2 class="inspector-title">${esc(b.alias)} 箱梁</h2><small>${esc(r.sourceUnit)} / ${esc(r.name.includes('右幅')?'右幅':'左幅')}</small><div class="code-box">${esc(r.code)}</div><dl class="kv"><dt>构件主键</dt><dd>同码关联梁场与建管</dd><dt>当前工序</dt><dd>${b.stage>=0?stageNames[b.stage]:'待生产'}</dd><dt>来源</dt><dd>${module==='yard'?'梁场台账':'既有桥梁切分模型'}</dd></dl><div class="actions"><button data-action="copyCode">复制编码</button><button data-action="${module==='management'?'to-yard':'to-management'}">${module==='management'?'梁场档案':'建管定位'}</button></div><h3 style="margin-top:24px">工序时间轴</h3><div class="timeline">${b.timeline.map((s,i)=>`<button class="${s.complete?'complete':''} ${i===selectedStep?'selected':''}" data-step="${i}" ${i===7&&!s.complete?'disabled':''}><span>${s.label}</span><small>${s.complete?s.time.slice(5,16):'未完成'}</small></button>`).join('')}</div><div class="step-detail"><h3>${esc(t.label)}</h3><dl class="kv"><dt>完成时间</dt><dd>${t.complete?esc(t.time):'待完成'}</dd><dt>施工班组</dt><dd>${esc(t.crew)}</dd></dl>${measure&&t.complete?`<span class="badge green">工序参数</span><dl class="kv">${Object.entries(measure).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(typeof v==="string"?v.replace(/（仿真）$/,""):v)}</dd>`).join('')}</dl>`:''}${selectedStep===7&&b.stage===7?'<p class="small">架设时间由现场施工记录自动回填，梁场与建管共用该条档案。</p>':''}</div>${b.stage<6?'<div class="actions"><button class="primary" data-action="advanceBeam">完成下一道工序</button></div>':''}${b.stage===6?`<div class="actions"><button data-action="releaseBeam" ${b.qualityReleased?'disabled':''}>${b.qualityReleased?'报验已通过':'架设报验'}</button><button class="primary" data-action="installBeam" ${b.qualityReleased?'':'disabled'}>架设</button></div><small>当前存梁待架；报验通过后才可登记现场架设。</small>`:''}`;}
function componentInspector(r){const quality=state.inspections.filter(i=>i.code===r.code);return`<span class="badge green">${r.done?'已完成':'待施工'}</span><h2 class="inspector-title">${esc(r.name)}</h2><div class="code-box">${esc(r.code)}</div><dl class="kv"><dt>所属标段</dt><dd>${esc(r.section||'待绑定标段')}</dd><dt>构件类型</dt><dd>${esc(r.category)}</dd><dt>模型源ID</dt><dd>${esc(r.sourceId)}</dd><dt>关联巡检</dt><dd>${quality.length}条</dd></dl><div class="actions"><button data-action="qualityForm">质检表单</button><button data-action="nearbyCameras">查看视频监控</button></div><h3 style="margin-top:22px">质量与安全记录</h3>${quality.map(i=>`<div class="inspection-card"><span class="badge ${i.stage===3?'green':'amber'}">${esc(i.status)}</span><h3>${esc(i.kind)}</h3><p class="small">${esc(i.issue)}</p><button class="link-button" data-inspection="${i.id}">查看发现、整改、复查与闭环</button></div>`).join('')||'<p class="small" style="margin-top:15px">暂无巡检记录</p>'}<div class="actions"><button data-action="newInspection">新增巡检</button><button data-action="copyCode">复制编码</button></div>`;}
function inspectionList(){const safety=sub==='safety',items=state.inspections.filter(i=>safety?i.kind==='安全巡检':i.kind!=='安全巡检');return `<p class="inspection-tip">${safety?'盾牌图标：安全巡检':'核验单图标：质量巡检'}。新增巡检后，图标定位到关联构件；点击可查看详情与闭环记录。</p><div class="inspection-list">${items.slice().reverse().map(i=>`<button data-inspection="${esc(i.id)}" data-kind="${i.kind==='安全巡检'?'safety':'quality'}">${inspectionIcon(i.kind)}<span><strong>${esc(i.component)}</strong><small>${esc(i.kind)} / ${esc(i.status)}</small></span></button>`).join('')||'<small>当前类型暂无巡检记录</small>'}</div>`;}
function inspectionModal(id){const item=state.inspections.find(x=>x.id===id);if(!item)return;showModal(item.kind+' / '+item.status,`<div class="inspection-summary" data-kind="${item.kind==='安全巡检'?'safety':'quality'}">${inspectionIcon(item.kind)}<div><h3>${esc(item.component||byCode.get(item.code)?.name||'工程构件')}</h3><p>${esc(item.kind)} / ${esc(item.status)}</p></div></div><div class="code-box">${esc(item.code)}</div><dl class="kv"><dt>巡检编号</dt><dd>${esc(item.id)}</dd><dt>责任人</dt><dd>${esc(item.assignee||'未指定')}</dd><dt>发现时间</dt><dd>${esc(item.trace?.[0]?.time||'')}</dd></dl><h3>问题描述</h3><p>${esc(item.issue)}</p>${item.form?`<dl class="kv">${Object.entries(item.form).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(typeof v==="string"?v.replace(/（仿真）$/,""):v)}</dd>`).join('')}</dl>`:''}${item.trace.map(t=>`<div class="trace"><strong>${esc(t.step)}</strong><p>${esc(t.detail==='复查通过，符合演示验收条件'?'复查通过，符合验收条件':t.detail)}</p><time>${esc(t.time)} / ${esc(t.person)}</time></div>`).join('')}${item.stage<3?`<div class="actions"><button class="primary" data-advance-inspection="${item.id}">${['','提交整改','复查通过','归档闭环'][item.stage+1]}</button></div>`:'<span class="badge green">发现—整改—复查—闭环已完成</span>'}`);}
function qualityForm(){const r=byCode.get(selectedCode);showModal('构件质量检验表单',`<span class="badge">质量报验单</span><div class="code-box">${r.code}</div><form id="qualityRecordForm" class="quality-form"><div><label>构件名称</label><input value="${esc(r.name)}" readonly></div><div><label>验收批号</label><input value="DJ-DY2-CP-20261206"></div><div><label>外观检查</label><input placeholder="填写外观检查结果"></div><div><label>尺寸偏差</label><input placeholder="填写实测偏差（mm）"></div><div><label>混凝土强度</label><input placeholder="填写强度等级和检测值"></div><div><label>验收结论</label><select><option>待验收</option><option>合格</option><option>整改后复查</option></select></div><div class="wide"><label>报验备注</label><textarea id="qualityNote" placeholder="填写报验备注"></textarea></div><div class="wide actions"><button type="button" class="primary" data-action="saveQuality">保存报验记录</button></div></form>`);}
function newInspection(){const r=byCode.get(selectedCode);showModal('新增构件巡检',`<div class="code-box">${r.code}</div><div class="quality-form"><div><label>巡检类型</label><select id="inspectionKind"><option ${sub==='safety'?'':'selected'}>质量巡检</option><option ${sub==='safety'?'selected':''}>安全巡检</option></select></div><div><label>责任人</label><input id="inspectionAssignee" value="王工"></div><div class="wide"><label>问题描述</label><textarea id="inspectionIssue" rows="3">${sub==='safety'?'临边防护缺失，需补设防护并复查':esc(r.category)+'外观局部缺陷需修补复查'}</textarea></div><div class="wide actions"><button class="primary" data-action="saveInspection">提交问题并关联构件</button></div></div>`);}
async function deviceModal(id){return showSiteDevice(id,{getScene:()=>sceneActive?scene:null,showModal,toast});}
function modelCamera(){const video=$('cameraVideo');if(!video)return;if(modalStream)modalStream.getTracks().forEach(t=>t.stop());modalStream=scene.capture();video.srcObject=modalStream;video.play().catch(()=>{});scene.requestRender();}
function chartSvg(values,threshold,unit,color,positive=false){const W=400,H=140,left=43,right=13,top=14,bottom=26,lo=positive?0:-threshold*1.4,hi=threshold*1.4,y=v=>top+(hi-v)/(hi-lo)*(H-top-bottom),x=i=>left+i/Math.max(1,values.length-1)*(W-left-right),path=values.map((v,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)).join(' ');return`<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${unit}监测时序曲线及阈值"><g stroke="#29465d" stroke-width=".6">${[0,.25,.5,.75,1].map(t=>`<line x1="${left}" x2="${W-right}" y1="${top+t*(H-top-bottom)}" y2="${top+t*(H-top-bottom)}"/>`).join('')}</g><line x1="${left}" x2="${W-right}" y1="${y(threshold)}" y2="${y(threshold)}" stroke="#bc687b" stroke-dasharray="4 4"/>${!positive?`<line x1="${left}" x2="${W-right}" y1="${y(-threshold)}" y2="${y(-threshold)}" stroke="#bc687b" stroke-dasharray="4 4"/>`:''}<text class="chart-label" x="2" y="${y(threshold)+4}">${threshold}</text><text class="chart-label" x="2" y="${y(0)+4}">0</text>${!positive?`<text class="chart-label" x="2" y="${y(-threshold)+4}">-${threshold}</text>`:''}<text class="chart-label" x="${left}" y="${H-5}">-60s</text><text class="chart-label" x="${W-42}" y="${H-5}">现在</text><text class="chart-label" x="${left}" y="10">${unit}</text><path d="${path}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round"/>${values.length?`<circle cx="${x(values.length-1)}" cy="${y(values.at(-1))}" r="3" fill="${color}"/>`:''}</svg>`;}
function renderCharts(){const cards=[['axial','轴向偏差','mm'],['elevation','高程偏差','mm'],['stress','主桁应力','MPa']];$('chartDock').innerHTML=`<div id="liveAlarm"></div><div class="chart-toolbar"><h2>${esc(monitoring.selected)}</h2><label>轴向阈值<input id="axialThreshold" type="number" min="2" max="30" value="${monitoring.thresholds.axial}">mm</label><button data-action="applyThreshold">应用阈值</button><span class="badge ${monitoring.running?'green':''}">${monitoring.running?'采样中':'待开始'}</span></div><div class="charts">${cards.map(([key,title,unit])=>{const values=monitoring.values[key],v=values.at(-1)||0,t=monitoring.thresholds[key],ratio=Math.abs(v)/t,color=ratio>1?'#ff667e':ratio>.8?'#ffbb66':'#4ec8ee';return`<div class="chart-card"><h3>${title}<strong style="color:${color}">${v.toFixed(2)}<small> ${unit}</small></strong></h3>${chartSvg(values,t,unit,color,key==='stress')}<small>${key==='stress'?'上限':'上下限'} ${key==='stress'?'':'±'}${t}${unit} / ${ratio>1?'超限告警':ratio>.8?'接近阈值':'阈值内'}</small></div>`}).join('')}</div>`;const last=state.alarms.find(a=>a.status!=='已处置');if(last)$('liveAlarm').innerHTML=`<div class="alarm-banner"><span>超限告警：${esc(last.type)} ${Number(last.value).toFixed(2)}${last.unit} / 阈值 ${last.threshold}${last.unit}</span><button data-action="alarmList">查看处置</button></div>`;}
async function monitoringTick(){monitoring.t++;monitoring.distance=Math.min(60,monitoring.distance+.7);const t=monitoring.t;if(monitoring.forced)monitoring.forceUntil=t+5;const peak=t<=monitoring.forceUntil||t>=12&&t<18;monitoring.forced=false;const v={axial:peak?12.4+Math.sin(t)*1.2:Math.sin(t*.5)*3.7+Math.cos(t*.2),elevation:peak?8.7+Math.sin(t*.3):Math.sin(t*.35)*2.6,stress:peak?186+Math.sin(t)*5:113+Math.sin(t*.3)*14};
 for(const key of Object.keys(v)){monitoring.values[key].push(v[key]);if(monitoring.values[key].length>60)monitoring.values[key].shift();if(Math.abs(v[key])>monitoring.thresholds[key]&&!monitoring.alerted.has(key)){monitoring.alerted.add(key);const code=records.find(r=>r.asset==='launch'&&r.category==='主桥钢桁梁').code;post('alarm',{code,type:({axial:'钢桁梁轴向偏差',elevation:'支点顶高程偏差',stress:'主桁应力'})[key],value:v[key],threshold:monitoring.thresholds[key],unit:key==='stress'?'MPa':'mm'}).catch(error);}}
 scene?.startLaunchDistance(monitoring.distance);if(module==='launch'){renderCharts();if($('launchDistance'))$('launchDistance').textContent=monitoring.distance.toFixed(1)+' m';if($('launchProgress'))$('launchProgress').style.width=monitoring.distance/60*100+'%';}if(monitoring.distance>=60)stopMonitoring();
}
function stopMonitoring(){monitoring.running=false;clearInterval(monitoring.timer);monitoring.timer=null;}
function startMonitoring(){if(monitoring.running)stopMonitoring();else{monitoring.running=true;monitoring.timer=setInterval(monitoringTick,900);}render();}
function alarmList(){showModal('统一告警台账 / 跨系统流转',state.alarms.length?state.alarms.map(a=>`<div class="inspection-card"><span class="badge ${a.status==='已处置'?'green':'red'}">${a.status}</span><h3>${esc(a.type)}：${Number(a.value).toFixed(2)}${a.unit}</h3><p class="small">阈值 ${a.threshold}${a.unit} / ${a.time}</p><div class="code-box">${esc(a.code)}</div>${a.status==='已处置'?`<small>处置时间 ${a.resolvedAt}</small>`:`<button data-ack-alarm="${a.id}">确认处置</button>`}</div>`).join(''):'<div class="callout">暂无告警记录</div>');}
function renderGuide(){$('guideIndex').textContent=String(guide+1).padStart(2,'0')+' / 06';$('guideTitle').textContent=steps[guide][1];$('guideHint').textContent=steps[guide][2];$('guidePrevious').disabled=guide===0;$('guideNext').textContent=guide===5?'返回首页':'下一步';$('guideMenu').innerHTML=steps.map((s,i)=>`<button data-guide="${i}" class="${guide===i?'active':''}"><span>${String(i+1).padStart(2,'0')}　${s[1]}</span><small>${s[0]==='portal'?'门户':'进入模块'}</small></button>`).join('');}
async function goStep(i){
 closeModal();
 if(i===2)siteSection='DJ-DY2';
 const alias=i===1?'Y-0231':i===3?'Y-0229':null;
 return changeModule(steps[i][0],{code:byAlias.get(alias)?.code});
}
function download(name,content,type='application/json'){const blob=new Blob([content],{type}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function about(){
 showModal('场景信息',`<dl class="kv">
 <dt>工程范围</dt><dd>武进特大桥、京杭运河大桥及主线高架桥、九曲河特大桥、新鹤溪河大桥</dd>
 <dt>构件台账</dt><dd>${num(project.statistics.codedComponents)} 个编码，${project.yardCodes.length} 片梁关联存梁位置</dd>
 <dt>地图与高程</dt><dd>2021 年影像 · 高程比例 1∶1 · <a id="mapCredit" href="./textures/NOTICE.md" target="_blank" rel="noopener">地图来源与版权 ↗</a></dd>
 <dt>场景基准</dt><dd>河面采用参考水位，导梁尺寸依据照片估算。</dd>
 <dt>记录存储</dt><dd>当前浏览器</dd>
 </dl><div class="actions"><button data-action="showBinding">查看构件编码</button><button data-action="exportState">导出台账</button><button data-action="resetConfirm">重置台账</button></div>`);
}
async function action(name){
 if(name==='beginGuide')return goStep(1);
 if(name==='closeInspector'){selectedCode=null;scene?.clearSelection();$('inspector').hidden=true;return;}
 if(name==='copyCode'){await navigator.clipboard.writeText(selectedCode);toast('构件编码已复制');return;}
 if(name==='downloadModel'){const a=document.createElement('a');a.href='models/bound/'+selectedCode+'.glb';a.download=selectedCode+'.glb';a.click();return;}
 if(name==='to-management')return changeModule('management',{code:selectedCode});
 if(name==='to-yard'){const code=selectedCode;await changeModule('yard',{code});if(state.beams[code]?.stage===7)toast('该梁已架设，梁场中保留同码生产档案');return;}
 if(name==='advanceBeam'){await post('beam/advance',{code:selectedCode});toast('工序已完成，统一台账同步更新');return;}
 if(name==='releaseBeam'){await post('beam/release',{code:selectedCode});toast('报验通过，可登记现场架设');return;}
 if(name==='installBeam'){await post('beam/install',{code:selectedCode});toast('已架设，时间自动回填至梁场时间轴');return;}
 if(name==='qualityForm')return qualityForm();if(name==='newInspection')return newInspection();
 if(name==='saveInspection'){const kind=$('inspectionKind').value,issue=$('inspectionIssue').value.trim(),assignee=$('inspectionAssignee').value.trim();if(!issue)throw Error('请填写巡检问题描述');await post('inspection',{code:selectedCode,component:byCode.get(selectedCode).name,kind,issue,assignee});sub=kind==='安全巡检'?'safety':'inspection';scene?.setProgressView(sub);render();closeModal();toast('巡检已保存，点击构件旁图标可查看详情');return;}
 if(name==='saveQuality'){const form=Object.fromEntries([...$('qualityRecordForm').querySelectorAll('input,select,textarea')].map(e=>[e.parentElement.querySelector('label').textContent,e.value]));await post('inspection',{code:selectedCode,component:byCode.get(selectedCode).name,kind:'质量报验',issue:$('qualityNote').value.trim()||'构件质量报验',assignee:'质量负责人 李健',form});closeModal();toast('完整报验表已关联构件档案');return;}
 if(name==='nearbyCameras'){if(!sceneActive)return toast('场景加载完成后可定位附近机位');scene.showDevices('component',byCode.get(selectedCode));toast('已显示附近机位');return;}
 if(name==='modelCamera')return modelCamera();
 if(name==='loadVideoUrl'){let u;try{u=new URL($('videoUrl').value);if(!['http:','https:'].includes(u.protocol))throw Error();}catch{throw Error('请输入有效的HTTP或HTTPS视频URL');}const video=$('cameraVideo');if(modalStream)modalStream.getTracks().forEach(t=>t.stop());modalStream=null;video.srcObject=null;video.src=u.href;video.onerror=()=>toast('视频源不可播放，请检查地址、跨域限制或改用模型机位');await video.play().catch(()=>toast('请在视频窗口点击播放'));return;}
 if(name==='launchStart')return startMonitoring();if(name==='forceAlarm'){monitoring.forced=true;toast('已启动超限告警测试');return;}
 if(name==='launchReset'){stopMonitoring();Object.assign(monitoring,{t:0,distance:0,forced:false,forceUntil:0,alerted:new Set(),values:{axial:[],elevation:[],stress:[]}});scene?.startLaunchDistance(0);render();return;}
 if(name==='applyThreshold'){const v=Number($('axialThreshold').value);if(!(v>=2&&v<=30))throw Error('轴向阈值应在2至30mm之间');monitoring.thresholds.axial=v;renderCharts();toast('告警阈值已更新');return;}
 if(name==='alarmList')return alarmList();
 if(name==='fusionYard')return changeModule('yard',{code:byAlias.get('Y-0231').code});
 if(name==='fusionBuilt')return changeModule('management',{code:byAlias.get('Y-0229').code});
 if(name==='searchCode'){const q=$('fusionSearch').value.trim(),r=byCode.get(q)||byAlias.get(q)||(await loadRegistry()).get(q);if(!r)throw Error('未找到该编码或梁号');return changeModule(r.asset==='jhy'?'management':'yard',{code:r.code});}
 if(name==='exportCodes'){await loadRegistry();const rows=[['构件编码','梁号','构件名称','标段','模型资产','源构件ID','三维特征ID'],...records.map(r=>[r.code,r.alias,r.name,r.section,r.asset,r.sourceId,r.featureId])];download('丹金高速构件编码映射.csv','\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');return;}
 if(name==='exportState'){download('统一构件台账.json',JSON.stringify(state,null,2));return;}
 if(name==='showBinding'){showModal('模型切分与构件编码绑定',`<div class="metric-grid"><div class="metric"><small>已编码构件</small><strong>${num(project.statistics.codedComponents)}</strong></div><div class="metric"><small>梁场绑定实例</small><strong>${project.yardCodes.length}</strong></div></div><p>按原桥梁构件索引边界切分，梁片、桩基、墩柱、承台等保留独立特征ID；模型特征与统一构件主键一一对应。梁场模型实例使用与桥梁安装位置相同的构件编码。</p><table style="margin-top:20px"><thead><tr><th>梁片</th><th>唯一构件编码</th><th>模型特征ID</th></tr></thead><tbody>${['Y-0229','Y-0230','Y-0231'].map(a=>{const r=byAlias.get(a);return`<tr><td>${a}</td><td><code>${r.code}</code></td><td>${r.featureId}</td></tr>`}).join('')}</tbody></table><div class="actions"><button data-action="exportCodes">导出完整编码映射</button></div>`);return;}
 if(name==='sourceMapping'){showModal('多源数据字段映射',`<table><thead><tr><th>来源</th><th>源字段</th><th>统一字段</th></tr></thead><tbody><tr><td>三维模型</td><td>featureId / sourceId</td><td>componentCode</td></tr><tr><td>梁场生产</td><td>beamId / process / finishAt</td><td>componentCode / stage / time</td></tr><tr><td>现场巡检</td><td>elementId / issue / trace</td><td>componentCode / issue / workflow</td></tr><tr><td>物联监测</td><td>sensor / value / limit</td><td>componentCode / value / threshold</td></tr></tbody></table><div class="callout">所有事件按构件编码统一归集。业务数据保存于当前浏览器，刷新后保留，不会同步到其他设备。</div>`);return;}
 if(name==='resetConfirm'){showModal('重置本地台账',`<p>将清除当前浏览器新增的工序、巡检和告警，恢复初始台账。此操作无法撤销。</p><div class="actions"><button data-action="resetAll" class="primary">确认重置</button></div>`);return;}
 if(name==='resetAll'){stopMonitoring();await post('reset');monitoring.values={axial:[],elevation:[],stress:[]};monitoring.distance=0;monitoring.alerted.clear();scene?.startLaunchDistance(0);closeModal();toast('本地台账已恢复');}
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled||!state)return;const d=b.dataset;(async()=>{
 if(d.module)return changeModule(d.module);if(d.code)return selectComponent(d.code,true);if(d.step!=null){selectedStep=Number(d.step);return renderInspector();}
 if(d.progressRange){if(!sceneActive){deferredRange=d.progressRange;return;}scene.focusProgressRange(...d.progressRange.split(',').map(Number));return;}
 if(d.sub){sub=d.sub;if(sub==='compare'){selectedCode=null;$('inspector').hidden=true;}scene?.setProgressView(sub);render();if(['quality','inspection','safety'].includes(sub)){const r=records.find(r=>r.asset==='jhy'&&r.category==='承台');selectComponent(r.code,true);if(sub==='quality')qualityForm();}if(sub==='planned')showModal('计划进度',`<table><thead><tr><th>工程部位</th><th>计划状态</th><th>计划完成</th></tr></thead><tbody><tr><td>全部下部结构</td><td>已完成</td><td>2026-11-30</td></tr><tr><td>第1、2孔箱梁</td><td>架设完成</td><td>2026-12-05</td></tr><tr><td>第3孔箱梁</td><td>计划架设</td><td>2026-12-06</td></tr></tbody></table>`);return;}
 if(d.section){siteSection=d.section;render();if(sceneActive)scene.showDevices(siteSection==='DJ-DY2'?'yard':null);return;}
 if(d.device)return deviceModal(d.device);if(d.fusion!=null){fusionTab=Number(d.fusion);return render();}if(d.monitor){monitoring.selected=d.monitor;return render();}
 if(d.inspection)return inspectionModal(d.inspection);if(d.advanceInspection){const id=d.advanceInspection;await post('inspection/advance',{id});return inspectionModal(id);}if(d.ackAlarm){await post('alarm/ack',{id:d.ackAlarm});return alarmList();}
 if(d.guide!=null)return goStep(Number(d.guide));if(d.source!=null){fusionTab=2;render();return toast(['按构件编码归集 6 项监测指标','2 个梁场机位，支持切换视频源','业务系统：设计、梁场与建管统一台账','人工填报：质量与安全巡检记录'][Number(d.source)]);}
 if(d.action)return action(d.action);
})().catch(error);});
$('homeBrand').onclick=()=>changeModule('portal').catch(error);$('resetView').onclick=()=>scene.resetView();$('earthView').onclick=()=>scene.earth();$('underground').onclick=()=>{const on=scene.setUnderground();$('underground').classList.toggle('active',on);};$('aboutButton').onclick=about;$('closeModal').onclick=closeModal;$('modal').addEventListener('click',e=>{if(e.target===$('modal'))closeModal();});$('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(error);$('userMenu').onclick=()=>{$('login').hidden=false;$('shell').hidden=true;stopMonitoring();};$('guideToggle').onclick=()=>$('guideMenu').hidden=!$('guideMenu').hidden;$('guidePrevious').onclick=()=>goStep(Math.max(0,guide-1)).catch(error);$('guideNext').onclick=()=>goStep(guide===5?0:guide+1).catch(error);document.addEventListener('keydown',e=>{if(e.key==='Escape'){scene?.clearSelection();selectedCode=null;$('inspector').hidden=true;closeModal();$('guideMenu').hidden=true;}});
function clock(){$('clock').textContent=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date());}clock();setInterval(clock,1000);
// The business index can serve lists, work orders and reports before any GPU code runs.
let activeBridge=new URLSearchParams(location.search).get('bridge');
let sceneActive=false, rendererPromise, navSerial=0, deferredRange=null, registration;
function indexRecords(rows){
 records=rows;
 byCode=new Map(rows.map(r=>[r.code,r]));
 byAlias=new Map(rows.filter(r=>r.alias&&r.asset==='jhy').map(r=>[r.alias,r]));
}
function loadRegistry(){
 return registration||=registry().then(map=>{
   if(map.size!==project.statistics.codedComponents)throw Error('构件台账不完整');
   indexRecords([...map.values()]);
   return byCode;
 }).catch(e=>{registration=null;throw e;});
}
function prepareRenderer(){
 if(!rendererPromise)rendererPromise=Promise.all([import('./scene.js?v=1.6.5'),loadRegistry()]).then(async ([{SceneManager}])=>{
   const manager=new SceneManager(project,records,{
     onPick:code=>selectComponent(code),onDevice:id=>deviceModal(id).catch(error),onInspection:inspectionModal,
     onLoading:text=>{
       if(!sceneActive)return;
       $('loading').hidden=!text;
       if(text)$('loadingText').textContent=text;
     },
     onStatus:toast
   });
   await manager.init();
   manager.updateState(state);
   manager.startLaunchDistance(monitoring.distance);
   scene=manager;
   return manager;
 }).catch(e=>{rendererPromise=null;throw e;});
 return rendererPromise;
}
async function activateScene(){
 const ticket=++navSerial;
 sceneActive=false;
 deferredRange=null;
 document.body.classList.remove('scene-active');
 $('fatal').hidden=true;
 $('loading').hidden=module==='fusion';
 $('loadingText').textContent=({portal:'正在加载'+project.assets[activeBridge].name,management:'正在加载京杭运河大桥',yard:'正在加载梁场模型',site:'正在加载工地模型',launch:'正在加载顶推模型'})[module]||'';
 try{
   const manager=await prepareRenderer();
   if(ticket!==navSerial)return;
   manager.activeBridge=activeBridge;
   await manager.setModule(module,sub);
   if(ticket!==navSerial)return;
   if(module==='site'&&siteSection!=='DJ-DY2')manager.showDevices(null);
   if(deferredRange&&sub==='compare')manager.focusProgressRange(...deferredRange.split(',').map(Number));
   if(selectedCode)manager.selectCode(selectedCode,true);
   sceneActive=true;
   $('loading').hidden=true;
   document.body.classList.add('scene-active');
   if(module!=='fusion')document.body.classList.add('has-scene');
 }catch(e){
   if(ticket!==navSerial)return;
   console.warn('Scene unavailable',e);
   $('loading').hidden=true;
   $('fatalText').textContent='三维场景暂不可用';
   $('fatal').hidden=false;
   $('retryScene').onclick=()=>activateScene();
 }
}
async function main(){
 const [definition,rows,initial]=await Promise.all([
   fetch('data/project.json?v=1.6.5').then(r=>r.json()),
   packedJSON('workspace.json'),window.djgsStaticStore.load()
 ]);
 project=definition;state=initial;indexRecords(rows);
 if(!['wj','jhy','jqh','xhx'].includes(activeBridge))activeBridge='wj';
 lastEvent=state.events[0]?.id||0;
 window.demo={get scene(){return scene},project,get records(){return records},get byCode(){return byCode},get byAlias(){return byAlias},
   get state(){return state},get module(){return module},monitoring,changeModule,selectComponent,goStep,post,action,
   get ready(){return sceneActive},get businessReady(){return !!state}};
 void changeModule(window.activateWorkspace());
 setInterval(async()=>{
   if(document.hidden)return;
   try{
     const next=await window.djgsStaticStore.load(),id=next.events[0]?.id||0;
     $('connectionStatus').textContent='';
     if(id!==lastEvent){state=next;lastEvent=id;scene?.updateState(state);render();}
   }catch{$('connectionStatus').textContent='台账读取中断';}
 },3000);
}
main().catch(e=>{console.error(e);window.startupError();});


$('displayMode').onchange=e=>scene.setDisplay(e.target.value);$('deckLayers').onclick=()=>scene.cycleDeck();$('terrainOverview').onclick=()=>scene.focusTerrain();

$('bridgeSelect').onchange=async e=>{
 activeBridge=e.target.value;selectedCode=null;
 const url=new URL(location.href);url.searchParams.set('bridge',activeBridge);
 history.replaceState(null,'',url);render();await activateScene();
};
$('roadView').onclick=()=>{if(sceneActive){$('displayMode').value='solid';scene.setDisplay('solid');scene.focusRoad();}else toast('桥梁加载完成后可查看路面');};
$('mainBridgeView').onclick=()=>{if(scene?.deckStage)scene.resetView();scene?.focusMainBridge();};

$('yardViews').onchange=e=>{
 const views={
  works:[[46,4,-113],245,.63,-.49],
  stock:[[-112,2,-107],156,-.25,-.41],
  entry:[[-19,10,4],151,.55,-.24],
  inside:[[105,5,-213],53,4.71,-.045]
 };
 const v=views[e.target.value];e.target.value='';
 if(v&&sceneActive){scene.clearSelection();scene.frame(...v);}
};
