'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const workspace=fs.readFileSync(path.join(root,'src','planner-workspace.js'),'utf8');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const lock=JSON.parse(fs.readFileSync(path.join(root,'package-lock.json'),'utf8'));
const html=fs.readFileSync(path.join(root,'src','index.html'),'utf8');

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

test('Planner loads the pinned local UMD package and CSS only when the timeline is opened',()=>{
 assert.equal(manifest.dependencies['frappe-gantt'],'1.2.2');
 assert.equal(lock.packages['node_modules/frappe-gantt'].version,'1.2.2');
 assert.equal(lock.packages['node_modules/frappe-gantt'].license,'MIT');
 assert.equal(lock.packages['node_modules/frappe-gantt'].integrity,'sha512-1+uPNRa92LBIeKiZCVhJMiGIifJk5ONaoerXI8eBREXWRZGGoTJR5ATpMpsnAQcyBA6Gnq5wIht4eL+e4eHMBA==');
 assert.match(workspace,/script\.src='\.\.\/node_modules\/frappe-gantt\/dist\/frappe-gantt\.umd\.js'/);
 assert.match(workspace,/stylesheet\.href='\.\.\/node_modules\/frappe-gantt\/dist\/frappe-gantt\.css'/);
 assert.match(workspace,/new Gantt\(host,safeTasks/);
 assert.match(workspace,/function loadGantt\(\)/);
 assert.doesNotMatch(workspace,/https?:\/\/(?:cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com)/i);
 assert.doesNotMatch(workspace,/import\('\.\/vendor\/frappe-gantt\/index\.js'\)/);
});

test('Frappe timeline is read-only and respects the local-only renderer policy',()=>{
 assert.match(workspace,/readonly:true/);
 assert.match(workspace,/readonly_dates:true/);
 assert.match(workspace,/readonly_progress:true/);
 assert.match(html,/script-src 'self'/);
 assert.match(html,/connect-src 'none'/);
});
