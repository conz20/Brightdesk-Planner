(function(){
'use strict';
const $=id=>document.getElementById(id);let plans=[],selected=null,query='',progress='',priority='',timelineVisible=false,ganttLoadPromise=null,ganttInstance=null,timelineRenderToken=0;
try{const data=JSON.parse(localStorage.getItem('brightdesk-planner-v1')||'[]');if(Array.isArray(data))plans=data;}catch{}
const current=()=>plans.find(p=>p.id===selected)||null;
const save=()=>{localStorage.setItem('brightdesk-planner-v1',JSON.stringify(plans));$('planner-status').textContent='Saved on this device';};
const replace=next=>{const i=plans.findIndex(p=>p.id===next.id);if(i>=0)plans[i]=next;save();render();};
function ensureScheduleDateFields(){
 const form=$('planner-new-task');
 if(!form||$('planner-task-start'))return;
 const fieldset=document.createElement('fieldset');
 fieldset.className='planner-schedule-fields';
 fieldset.style.display='grid';
 fieldset.style.gridTemplateColumns='repeat(2,minmax(0,1fr))';
 fieldset.style.gap='10px';
 fieldset.style.padding='10px';
 fieldset.style.border='1px solid var(--bd-border,#dfe2ea)';
 fieldset.style.borderRadius='8px';
 fieldset.style.minWidth='0';
 const legend=document.createElement('legend');
 legend.textContent='Schedule dates (optional)';
 fieldset.append(legend);
 for(const [id,labelText] of [['planner-task-start','Start date'],['planner-task-end','End date']]){
  const label=document.createElement('label');
  label.style.display='grid';
  label.style.gap='5px';
  label.textContent=labelText;
  const input=document.createElement('input');
  input.type='date';
  input.id=id;
  input.name=id==='planner-task-start'?'startDate':'endDate';
  input.setAttribute('aria-label',labelText);
  input.style.width='100%';
  input.style.minWidth='0';
  label.append(input);
  fieldset.append(label);
 }
 const submit=form.querySelector('button[type="submit"],input[type="submit"]');
 if(submit)form.insertBefore(fieldset,submit);else form.append(fieldset);
}
function openTaskScheduleDialog(plan,task){
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-labelledby','planner-schedule-dialog-title');
 dialog.style.maxWidth='min(94vw,440px)';
 dialog.style.width='100%';
 dialog.style.border='1px solid var(--bd-border,#dfe2ea)';
 dialog.style.borderRadius='12px';
 dialog.style.padding='22px';
 dialog.style.color='inherit';
 dialog.style.boxShadow='0 18px 55px #17172930';
 const form=document.createElement('form');
 const heading=document.createElement('h2');
 heading.id='planner-schedule-dialog-title';
 heading.textContent='Task schedule';
 const intro=document.createElement('p');
 intro.textContent='Set both dates to place this task on the timeline. Leave both blank to keep it unscheduled.';
 form.append(heading,intro);
 const inputs={};
 for(const [key,labelText] of [['startDate','Start date'],['endDate','End date']]){
  const label=document.createElement('label');
  label.style.display='grid';
  label.style.gap='6px';
  label.style.margin='12px 0';
  label.textContent=labelText;
  const input=document.createElement('input');
  input.type='date';
  input.value=task[key]||'';
  input.name=key;
  input.setAttribute('aria-label',labelText);
  input.style.width='100%';
  label.append(input);
  form.append(label);
  inputs[key]=input;
 }
 const actions=document.createElement('div');
 actions.style.display='flex';
 actions.style.justifyContent='flex-end';
 actions.style.gap='8px';
 const cancel=document.createElement('button');
 cancel.type='button';
 cancel.className='secondary';
 cancel.textContent='Cancel';
 cancel.addEventListener('click',()=>dialog.close());
 const saveButton=document.createElement('button');
 saveButton.type='submit';
 saveButton.className='primary';
 saveButton.textContent='Save schedule';
 actions.append(cancel,saveButton);
 form.append(actions);
 form.addEventListener('submit',event=>{
  event.preventDefault();
  try{
   replace(window.BrightdeskPlannerService.updateTask(plan,task.id,{startDate:inputs.startDate.value,endDate:inputs.endDate.value}));
   dialog.close();
  }catch(error){$('planner-status').textContent=error.message;}
 });
 dialog.append(form);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.showModal();
 inputs.startDate.focus();
}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
function loadGantt(){
 if(!ganttLoadPromise){
  if(!document.querySelector('link[data-brightdesk-frappe-gantt]')){
   const stylesheet=document.createElement('link');
   stylesheet.rel='stylesheet';
   stylesheet.href='../node_modules/frappe-gantt/dist/frappe-gantt.css';
   stylesheet.dataset.brightdeskFrappeGantt='true';
   document.head.append(stylesheet);
  }
  ganttLoadPromise=new Promise((resolve,reject)=>{
   if(typeof window.Gantt==='function'){resolve(window.Gantt);return;}
   const script=document.createElement('script');
   script.src='../node_modules/frappe-gantt/dist/frappe-gantt.umd.js';
   script.async=true;
   script.dataset.brightdeskFrappeGantt='true';
   script.onload=()=>{
    if(typeof window.Gantt==='function')resolve(window.Gantt);
    else{ganttLoadPromise=null;script.remove();reject(new Error('The local Frappe Gantt bundle did not expose its chart constructor.'));}
   };
   script.onerror=()=>{
    ganttLoadPromise=null;
    script.remove();
    reject(new Error('The local Frappe Gantt bundle could not be loaded from the installed app.'));
   };
   document.head.append(script);
  });
 }
 return ganttLoadPromise;
}
function ensureTimelineUI(){
 const board=$('planner-board');
 if(!board||$('planner-timeline-panel'))return;
 const toolbar=document.createElement('div');
 toolbar.className='planner-timeline-toolbar';
 toolbar.style.display='flex';
 toolbar.style.alignItems='center';
 toolbar.style.flexWrap='wrap';
 toolbar.style.gap='10px';
 toolbar.style.margin='14px 0';
 const toggle=document.createElement('button');
 toggle.type='button';
 toggle.id='planner-timeline-toggle';
 toggle.textContent='Show timeline';
 toggle.setAttribute('aria-expanded','false');
 const scaleLabel=document.createElement('label');
 scaleLabel.textContent='Timeline scale';
 scaleLabel.style.display='inline-flex';
 scaleLabel.style.alignItems='center';
 scaleLabel.style.gap='6px';
 const scale=document.createElement('select');
 scale.id='planner-timeline-scale';
 scale.setAttribute('aria-label','Timeline scale');
 for(const value of ['Day','Week','Month','Year']){
  const option=document.createElement('option');
  option.value=value;
  option.textContent=value;
  scale.append(option);
 }
 scale.value='Week';
 scaleLabel.append(scale);
 toolbar.append(toggle,scaleLabel);
 const panel=document.createElement('section');
 panel.id='planner-timeline-panel';
 panel.hidden=true;
 panel.setAttribute('aria-label','Project timeline');
 panel.style.margin='12px 0';
 panel.style.padding='16px';
 panel.style.border='1px solid var(--bd-border,#dfe2ea)';
 panel.style.borderRadius='12px';
 const heading=document.createElement('h2');
 heading.textContent='Project timeline';
 const host=document.createElement('div');
 host.id='planner-gantt-host';
 host.setAttribute('role','region');
 host.setAttribute('aria-label','Read-only project timeline chart');
 host.style.width='100%';
 host.style.minHeight='150px';
 host.style.overflowX='auto';
 const unscheduled=document.createElement('section');
 unscheduled.id='planner-timeline-unscheduled';
 unscheduled.hidden=true;
 const unscheduledHeading=document.createElement('h3');
 unscheduledHeading.textContent='Unscheduled tasks';
 const list=document.createElement('ul');
 list.id='planner-timeline-unscheduled-list';
 unscheduled.append(unscheduledHeading,list);
 panel.append(heading,host,unscheduled);
 board.after(toolbar);
 toolbar.after(panel);
 toggle.addEventListener('click',()=>{
  timelineVisible=!timelineVisible;
  panel.hidden=!timelineVisible;
  toggle.textContent=timelineVisible?'Hide timeline':'Show timeline';
  toggle.setAttribute('aria-expanded',String(timelineVisible));
  if(timelineVisible){const plan=current();if(plan)renderTimeline(plan);}
  else{timelineRenderToken++;ganttInstance=null;host.replaceChildren();}
 });
 scale.addEventListener('change',()=>{
  if(ganttInstance)ganttInstance.change_view_mode(scale.value);
 });
}
async function renderTimeline(plan){
 const token=++timelineRenderToken;
 const host=$('planner-gantt-host');
 const list=$('planner-timeline-unscheduled-list');
 const unscheduledSection=$('planner-timeline-unscheduled');
 if(!host||!list||!unscheduledSection)return;
 const scheduledTasks=window.BrightdeskPlannerService.toGanttTasks(plan);
 const unscheduledTasks=plan.tasks.filter(task=>!task.startDate&&!task.endDate);
 list.replaceChildren();
 for(const task of unscheduledTasks){
  const item=document.createElement('li');
  item.textContent=task.title;
  list.append(item);
 }
 unscheduledSection.hidden=unscheduledTasks.length===0;
 host.replaceChildren();
 if(!scheduledTasks.length){
  host.textContent='No tasks have schedule dates yet. Use Set schedule on a task card to add them.';
  ganttInstance=null;
  return;
 }
 host.textContent='Loading the local timeline…';
 try{
  const Gantt=await loadGantt();
  if(token!==timelineRenderToken||!timelineVisible||current()?.id!==plan.id)return;
  host.replaceChildren();
  const safeTasks=scheduledTasks.map(task=>({...task,name:escapeHtml(task.name)}));
  ganttInstance=new Gantt(host,safeTasks,{
   view_mode:$('planner-timeline-scale').value||'Week',
   readonly:true,
   readonly_dates:true,
   readonly_progress:true,
   popup_on:'click',
   scroll_to:'today'
  });
 }catch(error){
  if(token!==timelineRenderToken)return;
  host.textContent='The local timeline could not be loaded. Your task data is still saved.';
  $('planner-status').textContent='Timeline load failed: '+error.message;
 }
}
function render(){
 if(!selected||!plans.some(p=>p.id===selected))selected=plans[0]?.id||null;
 const side=$('planner-sidebar-items');side.innerHTML='';
 plans.forEach(p=>{const b=document.createElement('button');b.type='button';b.className='planner-side-item'+(p.id===selected?' active':'');b.textContent=p.title;b.onclick=()=>{selected=p.id;render();};side.append(b);});
 const p=current();$('planner-empty').hidden=!!p;$('planner-detail').hidden=!p;if(!p){$('planner-title').textContent='Your plans';return;}
 $('planner-title').textContent=p.title;$('planner-description').textContent=p.description||'Organise work into buckets and tasks.';
 const bucketSelect=$('planner-task-bucket');bucketSelect.innerHTML='';p.buckets.forEach(b=>{const o=document.createElement('option');o.value=b.id;o.textContent=b.name;bucketSelect.append(o);});
 const board=$('planner-board');board.innerHTML='';
 ensureTimelineUI();
 const scheduledTaskIds=new Set(window.BrightdeskPlannerService.toGanttTasks(p).map(task=>task.id));
 p.buckets.forEach(bucket=>{
  const column=document.createElement('section');column.className='planner-column';
  const head=document.createElement('header'),name=document.createElement('b');name.textContent=bucket.name;const count=p.tasks.filter(t=>t.bucketId===bucket.id).length;const badge=document.createElement('span');badge.textContent=String(count);head.append(name,badge);
  const remove=document.createElement('button');remove.type='button';remove.className='planner-bucket-delete';remove.textContent='×';remove.title='Delete bucket';remove.onclick=()=>{if(confirm('Delete this bucket and move its tasks to another bucket?')){try{replace(window.BrightdeskPlannerService.deleteBucket(p,bucket.id));}catch(e){$('planner-status').textContent=e.message;}}};head.append(remove);column.append(head);
  const tasks=window.BrightdeskPlannerService.filterTasks(p,{bucketId:bucket.id,query,progress,priority});
  tasks.forEach(task=>{const card=document.createElement('article');card.className='planner-task-card';const title=document.createElement('b');title.textContent=task.title;card.append(title);if(task.description){const d=document.createElement('p');d.textContent=task.description;card.append(d);}const meta=document.createElement('small');const scheduled=scheduledTaskIds.has(String(task.id));meta.textContent=[task.priority+' priority',task.progress.replace('-',' '),task.dueDate?'Due '+task.dueDate:'',scheduled?'Scheduled '+task.startDate+' – '+task.endDate:'No dates scheduled',task.assignedTo?'Assigned: '+task.assignedTo:''].filter(Boolean).join(' · ');card.append(meta);
   const controls=document.createElement('div');controls.className='planner-task-controls';const state=document.createElement('select');[['not-started','Not started'],['in-progress','In progress'],['completed','Completed']].forEach(([v,n])=>{const o=document.createElement('option');o.value=v;o.textContent=n;state.append(o);});state.value=task.progress;state.setAttribute('aria-label','Task progress');state.onchange=()=>replace(window.BrightdeskPlannerService.updateTask(p,task.id,{progress:state.value}));controls.append(state);
   const schedule=document.createElement('button');schedule.type='button';schedule.textContent=task.startDate&&task.endDate?'Edit schedule':'Set schedule';schedule.setAttribute('aria-label',(task.startDate&&task.endDate?'Edit schedule for ':'Set schedule for ')+task.title);schedule.onclick=()=>openTaskScheduleDialog(p,task);controls.append(schedule);
   const edit=document.createElement('button');edit.type='button';edit.textContent='Edit';edit.onclick=()=>{const value=prompt('Task title',task.title);if(value===null)return;try{replace(window.BrightdeskPlannerService.updateTask(p,task.id,{title:value}));}catch(e){$('planner-status').textContent=e.message;}};controls.append(edit);
   const del=document.createElement('button');del.type='button';del.textContent='Delete';del.onclick=()=>{if(confirm('Delete this task?'))replace(window.BrightdeskPlannerService.deleteTask(p,task.id));};controls.append(del);card.append(controls);column.append(card);
  });
  if(!tasks.length){const empty=document.createElement('p');empty.className='planner-column-empty';empty.textContent=query||progress||priority?'No matching tasks':'No tasks yet';column.append(empty);}
  board.append(column);
 });
 if(timelineVisible)renderTimeline(p);
}
$('planner-new-plan').addEventListener('submit',e=>{e.preventDefault();try{const p=window.BrightdeskPlannerService.createPlan({title:$('planner-new-name').value});plans.push(p);selected=p.id;$('planner-new-plan').reset();save();render();}catch(err){$('planner-status').textContent=err.message;}});
$('planner-rename').addEventListener('click',()=>{const p=current();if(!p)return;const title=prompt('Plan name',p.title);if(title===null)return;try{replace(window.BrightdeskPlannerService.updatePlan(p,{title}));}catch(e){$('planner-status').textContent=e.message;}});
$('planner-new-bucket').addEventListener('submit',e=>{e.preventDefault();const p=current();if(!p)return;try{replace(window.BrightdeskPlannerService.addBucket(p,{name:$('planner-bucket-name').value}));$('planner-new-bucket').reset();}catch(err){$('planner-status').textContent=err.message;}});
ensureScheduleDateFields();
$('planner-new-task').addEventListener('submit',e=>{e.preventDefault();const p=current();if(!p)return;try{replace(window.BrightdeskPlannerService.addTask(p,{title:$('planner-task-title').value,description:$('planner-task-description').value,bucketId:$('planner-task-bucket').value,priority:$('planner-task-priority').value,progress:$('planner-task-progress').value,dueDate:$('planner-task-due').value,startDate:$('planner-task-start').value,endDate:$('planner-task-end').value,assignedTo:$('planner-task-assignee').value}));$('planner-new-task').reset();}catch(err){$('planner-status').textContent=err.message;}});
$('planner-search').addEventListener('input',e=>{query=e.target.value;render();});
$('planner-progress-filter').addEventListener('change',e=>{progress=e.target.value;render();});
$('planner-priority-filter').addEventListener('change',e=>{priority=e.target.value;render();});
window.BrightdeskPlannerUI={render};
})();
