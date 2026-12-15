

export const PROGRESS_COLORS={ahead:'#38dba0',late:'#ffd04b',normal:'#2c99ff'};
export const SURFACE_CATEGORIES=new Set(['铺装','道路铺装','道路标线','调平层']);
export function pierNumber(record){
 const match=(record.sourceUnit||record.name||'').match(/(\d+)号/);
 return match?Number(match[1]):null;
}
export function comparisonStatus(record){
 const pier=record.category==='墩柱'?pierNumber(record):null;
 return pier>=129&&pier<=140?'ahead':pier>=110&&pier<=128?'late':'normal';
}
export function comparisonSummary(records){
 const result={ahead:{piers:new Set(),components:0},late:{piers:new Set(),components:0},normal:{piers:new Set(),components:0}};
 for(const r of records){if(r.asset!=='jhy'||r.category!=='墩柱')continue;const item=result[comparisonStatus(r)],pier=pierNumber(r);item.components++;if(pier!==null)item.piers.add(pier);}
 return Object.fromEntries(Object.entries(result).map(([key,value])=>[key,{piers:value.piers.size,components:value.components}]));
}
export function inspectionIcon(kind){
 const safety=kind==='安全巡检';
 const path=safety?'<path d="M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="M12 8v5m0 3h.01"/>':'<path d="M8 5H5v16h14V5h-3M9 3h6v5H9z"/><path d="M8 14l3 3 5-6"/>';
 return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

// Buttons are projected from the coded component's model coordinates. They stay
// clickable at any zoom and do not change model geometry or feature identities.
export class InspectionMarkers{
 constructor(scene){this.scene=scene;this.items=new Map();this.point=scene.camera.position.clone();}
 sync(records=[]){
  const live=new Set();const locations=new Map();
  for(const record of records){
   const component=this.scene.byCode.get(record.code);if(!component?.center)continue;
   live.add(record.id);let item=this.items.get(record.id);
   if(!item){const button=document.createElement('button');button.className='inspection-marker';button.type='button';button.onclick=e=>{e.stopPropagation();this.scene.onInspection?.(record.id);};this.scene.labelLayer.append(button);item={button};this.items.set(record.id,item);}
   const safety=record.kind==='安全巡检',groupIndex=locations.get(record.code)||0;locations.set(record.code,groupIndex+1);
   const column=groupIndex%5,shift=column?Math.ceil(column/2)*48*(column%2?1:-1):0;
   Object.assign(item,{record,component,offset:[shift,-Math.floor(groupIndex/5)*54],anchor:this.point.clone().set(component.center[0],Math.max(component.bounds?.[1]?.[1]??component.center[1],component.center[1])+3,component.center[2])});
   const button=item.button;button.dataset.inspectionId=record.id;button.dataset.kind=safety?'safety':'quality';button.dataset.code=record.code;button.dataset.closed=String(record.stage===3);button.setAttribute('aria-label',record.kind+'：'+component.name+'，'+record.status);button.title=record.kind+' / '+component.name+' / '+record.status;
   if(item.signature!==[record.kind,record.stage,record.status].join('|')){button.innerHTML=inspectionIcon(record.kind);const name=document.createElement('span');name.textContent=safety?'安全':'质量';button.append(name);const dot=document.createElement('i');dot.className='inspection-state';button.append(dot);item.signature=[record.kind,record.stage,record.status].join('|');}
  }
  for(const [id,item]of this.items)if(!live.has(id)){item.button.remove();this.items.delete(id);}
  this.update();
 }
 update(){
  const s=this.scene;
  for(const item of this.items.values()){
   const {record,component,button}=item,safety=record.kind==='安全巡检';
   const filter=s.view==='safety'?safety:['inspection','quality'].includes(s.view)?!safety:true;
   const show=s.module==='management'&&!s.earthMode&&filter&&s.models[component.asset]?.root.visible;
   this.point.copy(item.anchor).project(s.camera);
   button.hidden=!show||this.point.z<-1||this.point.z>1||Math.abs(this.point.x)>1.1||Math.abs(this.point.y)>1.1;
   if(!button.hidden){button.style.left=((this.point.x*.5+.5)*innerWidth+item.offset[0])+'px';button.style.top=((-this.point.y*.5+.5)*innerHeight+item.offset[1])+'px';}
  }
 }
}
