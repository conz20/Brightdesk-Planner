'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const planner=require('../src/planner-service');
const fixed={now:new Date('2026-11-02T10:00:00.000Z'),id:'plan-1',bucketId:'bucket-1'};
test('creates a plan with a starter bucket',()=>{const p=planner.createPlan({title:'Website launch'},fixed);assert.equal(p.title,'Website launch');assert.equal(p.buckets[0].id,'bucket-1');assert.equal(p.tasks.length,0);});
test('adds buckets and moves tasks safely when a bucket is deleted',()=>{let p=planner.createPlan({title:'Launch'},fixed);p=planner.addBucket(p,{name:'Doing'},{id:'doing'});p=planner.addTask(p,{title:'Write copy',bucketId:'doing'},{id:'task'});p=planner.deleteBucket(p,'doing');assert.equal(p.tasks[0].bucketId,'bucket-1');assert.equal(p.buckets.length,1);});
test('rejects duplicate buckets and deleting the final bucket',()=>{const p=planner.createPlan({title:'Launch'},fixed);assert.throws(()=>planner.addBucket(p,{name:'To do'}),/already exists/i);assert.throws(()=>planner.deleteBucket(p,'bucket-1'),/at least one bucket/i);});
test('creates and edits tasks with priority, progress and dates',()=>{let p=planner.createPlan({title:'Launch'},fixed);p=planner.addTask(p,{title:'Prepare demo',priority:'high',progress:'in-progress',dueDate:'2026-11-06',assignedTo:'Alex',labels:['Release']},{id:'t1'});assert.equal(p.tasks[0].priority,'high');assert.equal(p.tasks[0].progress,'in-progress');p=planner.updateTask(p,'t1',{progress:'completed',description:'Ready'});assert.equal(p.tasks[0].progress,'completed');assert.equal(p.tasks[0].description,'Ready');});
test('rejects invalid task titles, buckets, priorities, progress and dates',()=>{const p=planner.createPlan({title:'Launch'},fixed);assert.throws(()=>planner.addTask(p,{title:' '}),/task title is required/i);assert.throws(()=>planner.addTask(p,{title:'Task',bucketId:'missing'}),/bucket in this plan/i);assert.throws(()=>planner.addTask(p,{title:'Task',priority:'urgent'}),/priority/i);assert.throws(()=>planner.addTask(p,{title:'Task',progress:'blocked'}),/progress/i);assert.throws(()=>planner.addTask(p,{title:'Task',dueDate:'tomorrow'}),/valid due date/i);});
test('filters by bucket, progress, priority and search',()=>{let p=planner.createPlan({title:'Launch'},fixed);p=planner.addBucket(p,{name:'Doing'},{id:'doing'});p=planner.addTask(p,{title:'Write copy',bucketId:'bucket-1',priority:'high',progress:'in-progress',description:'Homepage'},{id:'1'});p=planner.addTask(p,{title:'Check stock',bucketId:'doing',priority:'low',progress:'not-started'},{id:'2'});assert.deepEqual(planner.filterTasks(p,{bucketId:'doing'}).map(t=>t.id),['2']);assert.deepEqual(planner.filterTasks(p,{priority:'high',query:'home'}).map(t=>t.id),['1']);});
test('deletes only the selected task',()=>{let p=planner.createPlan({title:'Launch'},fixed);p=planner.addTask(p,{title:'A'},{id:'a'});p=planner.addTask(p,{title:'B'},{id:'b'});p=planner.deleteTask(p,'a');assert.deepEqual(p.tasks.map(t=>t.id),['b']);});

test('scheduled task dates are optional and legacy task records remain supported',()=>{
 let p=planner.createPlan({title:'Launch'},fixed);
 p=planner.addTask(p,{title:'Unscheduled task'},{id:'u'});
 assert.equal(p.tasks[0].startDate,'');
 assert.equal(p.tasks[0].endDate,'');
 p=planner.updateTask(p,'u',{description:'Updated legacy-style task'});
 assert.equal(p.tasks[0].startDate,'');
 assert.equal(p.tasks[0].endDate,'');
});

test('scheduled task dates require a valid start/end pair in chronological order',()=>{
 const p=planner.createPlan({title:'Launch'},fixed);
 assert.throws(()=>planner.addTask(p,{title:'Missing end',startDate:'2026-11-03'}),/both a start date and an end date/i);
 assert.throws(()=>planner.addTask(p,{title:'Missing start',endDate:'2026-11-04'}),/both a start date and an end date/i);
 assert.throws(()=>planner.addTask(p,{title:'Bad start',startDate:'next monday',endDate:'2026-11-04'}),/valid start date/i);
 assert.throws(()=>planner.addTask(p,{title:'Bad end',startDate:'2026-11-03',endDate:'2026-02-30'}),/valid end date/i);
 assert.throws(()=>planner.addTask(p,{title:'Reversed dates',startDate:'2026-11-05',endDate:'2026-11-04'}),/end date must be on or after start date/i);
});

test('Gantt adapter returns only scheduled tasks with copied data and categorical progress mapping',()=>{
 let p=planner.createPlan({title:'Launch'},fixed);
 p=planner.addTask(p,{title:'Unscheduled',progress:'in-progress'},{id:'u'});
 p=planner.addTask(p,{title:'Draft',startDate:'2026-11-03',endDate:'2026-11-04',progress:'not-started'},{id:'a'});
 p=planner.addTask(p,{title:'Review',startDate:'2026-11-05',endDate:'2026-11-06',progress:'in-progress'},{id:'b'});
 p=planner.addTask(p,{title:'Release',startDate:'2026-11-07',endDate:'2026-11-08',progress:'completed'},{id:'c'});
 const before=structuredClone(p);
 const gantt=planner.toGanttTasks(p);
 assert.deepEqual(gantt,[
  {id:'a',name:'Draft',start:'2026-11-03',end:'2026-11-04',progress:0},
  {id:'b',name:'Review',start:'2026-11-05',end:'2026-11-06',progress:50},
  {id:'c',name:'Release',start:'2026-11-07',end:'2026-11-08',progress:100}
 ]);
 assert.deepEqual(p,before,'adapter must not mutate persisted Brightdesk task data');
 assert.notEqual(gantt[0],p.tasks[1],'adapter must return detached task objects');
});
