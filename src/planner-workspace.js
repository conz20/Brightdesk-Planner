(function(){
'use strict';
const $=id=>document.getElementById(id);
const plannerTypography=window.BrightdeskPlannerTypography;
if(!plannerTypography)throw new Error('Brightdesk Planner typography helper was not loaded.');
let plans=[],selected=null,query='',progress='',priority='';
let nativeSearchCache=null,nativeSearchToken=0;
try{const data=JSON.parse(localStorage.getItem('brightdesk-planner-v1')||'[]');if(Array.isArray(data))plans=data;}catch{}
const current=()=>plans.find(p=>p.id===selected)||null;
const write=()=>{try{localStorage.setItem('brightdesk-planner-v1',JSON.stringify(plans));$('planner-status').textContent='Saved on this device';return true;}catch(e){$('planner-status').textContent='Could not save plans: '+e.message;return false;}};
// The separate window has the AutoSave switch. Everywhere else changes are always saved.
const save=()=>window.BrightdeskFrame?.isStarted()?window.BrightdeskFrame.changed():write();
const ask=(title,value)=>window.BrightdeskFrame?.isStarted()?window.BrightdeskFrame.ask(title,value):Promise.resolve(prompt(title,value));
const arrange=()=>{if(window.BrightdeskFrame?.isStarted())window.BrightdeskProductWindow.arrange();};
const invalidateNativeSearch=()=>{nativeSearchToken+=1;nativeSearchCache=null;};
const replace=next=>{const i=plans.findIndex(p=>p.id===next.id);if(i>=0)plans[i]=next;invalidateNativeSearch();save();render();};
function render(){
 if(!selected||!plans.some(p=>p.id===selected))selected=plans[0]?.id||null;
 const side=$('planner-sidebar-items');side.innerHTML='';
 plans.forEach(p=>{const b=document.createElement('button');b.type='button';b.className='planner-side-item'+(p.id===selected?' active':'');b.textContent=p.title;b.onclick=()=>{selected=p.id;render();};side.append(b);});
 const p=current();$('planner-empty').hidden=!!p;$('planner-detail').hidden=!p;if(!p){$('planner-title').textContent='Your plans';arrange();return;}
 $('planner-title').textContent=p.title;$('planner-description').textContent=p.description||'Organise work into buckets and tasks.';
 const main=$('planner-detail');
 const fontSelect=$('planner-font-family');
 fontSelect.replaceChildren();
 const defaultFont=document.createElement('option');defaultFont.value='';defaultFont.textContent='Theme default (Inter)';fontSelect.append(defaultFont);
 plannerTypography.FONT_FAMILIES.forEach(family=>{const option=document.createElement('option');option.value=family;option.textContent=plannerTypography.fontFamilyLabel(family);fontSelect.append(option);});
 fontSelect.value=plannerTypography.getPlanFontFamily(p)||'';
 main.style.fontFamily=plannerTypography.fontFamilyStack(fontSelect.value);
 const bucketSelect=$('planner-task-bucket');bucketSelect.innerHTML='';p.buckets.forEach(b=>{const o=document.createElement('option');o.value=b.id;o.textContent=b.name;bucketSelect.append(o);});
 const board=$('planner-board');board.innerHTML='';
 p.buckets.forEach(bucket=>{
  const column=document.createElement('section');column.className='planner-column';column.dataset.bucketId=bucket.id;
  const head=document.createElement('header'),name=document.createElement('b');name.textContent=bucket.name;const count=p.tasks.filter(t=>t.bucketId===bucket.id).length;const badge=document.createElement('span');badge.textContent=String(count);head.append(name,badge);
  const remove=document.createElement('button');remove.type='button';remove.className='planner-bucket-delete';remove.textContent='×';remove.title='Delete bucket';remove.onclick=()=>{if(confirm('Delete this bucket and move its tasks to another bucket?')){try{replace(window.BrightdeskPlannerService.deleteBucket(p,bucket.id));}catch(e){$('planner-status').textContent=e.message;}}};head.append(remove);column.append(head);
  const cached=nativeSearchCache&&nativeSearchCache.planId===p.id&&nativeSearchCache.query===query;
  const tasks=window.BrightdeskPlannerService.filterTasks(p,{bucketId:bucket.id,query,progress,priority},cached?nativeSearchCache.taskIds:undefined);
  tasks.forEach(task=>{const card=document.createElement('article');card.className='planner-task-card';card.dataset.taskId=task.id;const title=document.createElement('b');title.textContent=task.title;card.append(title);if(task.description){const d=document.createElement('p');d.textContent=task.description;card.append(d);}const meta=document.createElement('small');meta.textContent=[task.priority+' priority',task.progress.replace('-',' '),task.dueDate?'Due '+task.dueDate:'',task.assignedTo?'Assigned: '+task.assignedTo:''].filter(Boolean).join(' · ');card.append(meta);
   const controls=document.createElement('div');controls.className='planner-task-controls';const state=document.createElement('select');[['not-started','Not started'],['in-progress','In progress'],['completed','Completed']].forEach(([v,n])=>{const o=document.createElement('option');o.value=v;o.textContent=n;state.append(o);});state.value=task.progress;state.setAttribute('aria-label','Task progress');state.onchange=()=>replace(window.BrightdeskPlannerService.updateTask(p,task.id,{progress:state.value}));controls.append(state);
   const edit=document.createElement('button');edit.type='button';edit.textContent='Edit';edit.onclick=async()=>{const value=await ask('Task title',task.title);if(value===null)return;try{replace(window.BrightdeskPlannerService.updateTask(p,task.id,{title:value}));}catch(e){$('planner-status').textContent=e.message;}};controls.append(edit);
   const del=document.createElement('button');del.type='button';del.textContent='Delete';del.onclick=()=>{if(confirm('Delete this task?'))replace(window.BrightdeskPlannerService.deleteTask(p,task.id));};controls.append(del);card.append(controls);column.append(card);
  });
  if(!tasks.length){const empty=document.createElement('p');empty.className='planner-column-empty';empty.textContent=query||progress||priority?'No matching tasks':'No tasks yet';column.append(empty);}
  board.append(column);
 });
 arrange();
}
$('planner-new-plan').addEventListener('submit',e=>{e.preventDefault();try{const p=window.BrightdeskPlannerService.createPlan({title:$('planner-new-name').value});plans.push(p);selected=p.id;$('planner-new-plan').reset();save();render();}catch(err){$('planner-status').textContent=err.message;}});
$('planner-rename').addEventListener('click',async()=>{const p=current();if(!p)return;const title=await ask('Plan name',p.title);if(title===null)return;try{replace(window.BrightdeskPlannerService.updatePlan(p,{title}));}catch(e){$('planner-status').textContent=e.message;}});
$('planner-new-bucket').addEventListener('submit',e=>{e.preventDefault();const p=current();if(!p)return;try{replace(window.BrightdeskPlannerService.addBucket(p,{name:$('planner-bucket-name').value}));$('planner-new-bucket').reset();}catch(err){$('planner-status').textContent=err.message;}});
$('planner-new-task').addEventListener('submit',e=>{e.preventDefault();const p=current();if(!p)return;try{const id=$('planner-new-task').dataset.taskId;const change=id?values=>window.BrightdeskPlannerService.updateTask(p,id,values):values=>window.BrightdeskPlannerService.addTask(p,values);replace(change({title:$('planner-task-title').value,description:$('planner-task-description').value,bucketId:$('planner-task-bucket').value,priority:$('planner-task-priority').value,progress:$('planner-task-progress').value,dueDate:$('planner-task-due').value,assignedTo:$('planner-task-assignee').value}));$('planner-new-task').reset();}catch(err){$('planner-status').textContent=err.message;}});
async function runNativePlannerSearch(token, plan, searchQuery) {
  const fallback=()=>{if(token===nativeSearchToken){nativeSearchCache=null;render();}};
  try {
    const info=await window.brightdesk.getNativeEngineInfo();
    if(token!==nativeSearchToken||current()?.id!==plan.id||query.trim()!==searchQuery)return;
    if(info?.native!==true||searchQuery.length>256||Array.from(searchQuery).some(character=>character.codePointAt(0)>127)){fallback();return;}
    const candidateTexts=[],candidateTaskIds=[];
    let totalBytes=0;
    for(const task of plan.tasks){
      for(const field of window.BrightdeskPlannerService.searchFields(task)){
        if(Array.from(field).some(character=>character.codePointAt(0)>127)){fallback();return;}
        totalBytes+=new TextEncoder().encode(field).length;
        if(candidateTexts.length>=10_000||totalBytes>8*1024*1024){fallback();return;}
        candidateTexts.push(field);
        candidateTaskIds.push(task.id);
      }
    }
    if(plan.tasks.length<100||totalBytes<5*1024*1024||candidateTexts.length<100){fallback();return;}
    if(candidateTexts.some(field=>field.includes('\0'))){fallback();return;}
    const packedCandidates=candidateTexts.join('\0');
    if(new TextEncoder().encode(packedCandidates).length>8*1024*1024){fallback();return;}
    const matches=await window.brightdesk.searchTextMatchesPacked(searchQuery,packedCandidates);
    if(token!==nativeSearchToken||current()?.id!==plan.id||query.trim()!==searchQuery)return;
    nativeSearchCache={planId:plan.id,query,taskIds:[...new Set(matches.map(index=>candidateTaskIds[index]).filter(Boolean))]};
    render();
  } catch { fallback(); }
}
$('planner-search').addEventListener('input',e=>{
  query=e.target.value;
  invalidateNativeSearch();
  render();
  const plan=current(),searchQuery=query.trim();
  if(!plan||!searchQuery||plan.tasks.length<100||searchQuery.length>256||Array.from(searchQuery).some(character=>character.codePointAt(0)>127))return;
  const token=++nativeSearchToken;
  void runNativePlannerSearch(token,plan,searchQuery);
});
$('planner-progress-filter').addEventListener('change',e=>{progress=e.target.value;render();});
$('planner-priority-filter').addEventListener('change',e=>{priority=e.target.value;render();});
$('planner-font-family').addEventListener('change',()=>{const p=current();if(!p)return;try{replace(plannerTypography.setPlanFontFamily(p,$('planner-font-family').value));}catch(e){$('planner-status').textContent=e.message;}});
const updateTask=(id,change)=>{try{replace(window.BrightdeskPlannerService.updateTask(current(),id,change));}catch(e){$('planner-status').textContent=e.message;}};
window.BrightdeskPlannerUI={render,write,current,updateTask,read:()=>JSON.stringify(plans),restore:text=>{plans=JSON.parse(text);render();}};
})();
