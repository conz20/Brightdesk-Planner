'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const workspace=fs.readFileSync(path.join(__dirname,'..','src','planner-workspace.js'),'utf8');

test('Planner creates accessible schedule date fields in the existing new-task form',()=>{
 assert.match(workspace,/function ensureScheduleDateFields\(\)/);
 assert.match(workspace,/planner-task-start/);
 assert.match(workspace,/planner-task-end/);
 assert.match(workspace,/type='date'/);
 assert.match(workspace,/startDate:\$\('planner-task-start'\)\.value/);
 assert.match(workspace,/endDate:\$\('planner-task-end'\)\.value/);
});

test('Planner task cards can edit a schedule using a keyboard-operable dialog',()=>{
 assert.match(workspace,/function openTaskScheduleDialog\(/);
 assert.match(workspace,/dialog\.showModal\(\)/);
 assert.match(workspace,/BrightdeskPlannerService\.updateTask\(plan,task\.id/);
 assert.match(workspace,/Edit schedule for /);
 assert.match(workspace,/Set schedule for /);
});

test('Planner creates schedule controls and keeps unscheduled tasks distinct',()=>{
 assert.match(workspace,/ensureScheduleDateFields\(\)/);
 assert.match(workspace,/toGanttTasks/);
 assert.match(workspace,/No dates scheduled/);
});

test('Planner uses its safe schedule adapter and does not load ESM directly from file pages',()=>{
 assert.match(workspace,/toGanttTasks\(p\)/);
 assert.match(workspace,/scheduledTaskIds\.has\(String\(task\.id\)\)/);
 assert.match(workspace,/No dates scheduled/);
 assert.doesNotMatch(workspace,/import\('\.\/vendor\/frappe-gantt\/index\.js'\)/);
});
