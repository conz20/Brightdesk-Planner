(function(){
'use strict';
const $=id=>document.getElementById(id);let plans=[],selected=null,query='',progress='',priority='';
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
function render(){
 if(!selected||!plans.some(p=>p.id===selected))selected=plans[0]?.id||null;
 const side=$('planner-sidebar-items');side.innerHTML='';
 plans.forEach(p=>{const b=document.createElement('button');b.type='button';b.className='planner-side-item'+(p.id===selected?' active':'');b.textContent=p.title;b.onclick=()=>{selected=p.id;render();};side.append(b);});
 const p=current();$('planner-empty').hidden=!!p;$('planner-detail').hidden=!p;if(!p){$('planner-title').textContent='Your plans';return;}
 $('planner-title').textContent=p.title;$('planner-description').textContent=p.description||'Organise work into buckets and tasks.';
 const bucketSelect=$('planner-task-bucket');bucketSelect.innerHTML='';p.buckets.forEach(b=>{const o=document.createElement('option');o.value=b.id;o.textContent=b.name;bucketSelect.append(o);});
 const board=$('planner-board');board.innerHTML='';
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
