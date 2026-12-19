// Keeps this script's names out of the scope that all page scripts share.
(() => {
  'use strict';
  const work = typeof module !== 'undefined' && module.exports ? require('./planner-work') : window.BrightdeskPlannerWork;
  const PRIORITIES = new Set(['low', 'normal', 'high']);
  const PROGRESS = new Set(['not-started', 'in-progress', 'completed']);
  const stamp = v => {
    const d = v instanceof Date ? v : new Date(v || Date.now());
    if (Number.isNaN(d.getTime())) throw new Error('A valid date is required.');
    return d.toISOString();
  };
  const makeId = p => globalThis.crypto?.randomUUID?.() || `${p}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const required = (v, label) => {
    const s = String(v ?? '').trim();
    if (!s) throw new Error(`A ${label} is required.`);
    if (s.length > 160) throw new Error(`${label} is too long.`);
    return s;
  };
  const date = v => {
    if (!v) return '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error('Enter a valid due date.');
    const d = new Date(v + 'T00:00:00.000Z');
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new Error('Enter a valid due date.');
    return v;
  };
  function createPlan(input = {}, opts = {}) {
    const now = stamp(opts.now);
    const bucket = { id: opts.bucketId || makeId('bucket'), name: 'To do', order: 0 };
    return {
      id: opts.id || makeId('plan'),
      title: required(input.title, 'plan name'),
      description: String(input.description ?? ''),
      buckets: [bucket],
      tasks: [],
      createdAt: now,
      updatedAt: now
    };
  }
  function clone(plan) {
    if (!plan || !plan.id || !Array.isArray(plan.buckets) || !Array.isArray(plan.tasks)) throw new Error('A valid plan is required.');
    return { ...plan, buckets: plan.buckets.map(b => ({ ...b })), tasks: plan.tasks.map(t => ({ ...t, labels: t.labels?.slice() || [] })) };
  }
  function updatePlan(plan, patch = {}, opts = {}) {
    const n = clone(plan);
    if (Object.hasOwn(patch, 'title')) n.title = required(patch.title, 'plan name');
    if (Object.hasOwn(patch, 'description')) n.description = String(patch.description ?? '');
    n.updatedAt = stamp(opts.now);
    return n;
  }
  function addBucket(plan, input = {}, opts = {}) {
    const n = clone(plan),
      name = required(input.name, 'bucket name');
    if (n.buckets.some(b => b.name.toLowerCase() === name.toLowerCase())) throw new Error('A bucket with that name already exists.');
    n.buckets.push({ id: opts.id || makeId('bucket'), name, order: n.buckets.length });
    n.updatedAt = stamp(opts.now);
    return n;
  }
  function renameBucket(plan, id, name, opts = {}) {
    const n = clone(plan),
      b = n.buckets.find(x => x.id === id);
    if (!b) throw new Error('Bucket not found.');
    const next = required(name, 'bucket name');
    if (n.buckets.some(x => x.id !== id && x.name.toLowerCase() === next.toLowerCase())) throw new Error('A bucket with that name already exists.');
    b.name = next;
    n.updatedAt = stamp(opts.now);
    return n;
  }
  function deleteBucket(plan, id, opts = {}) {
    const n = clone(plan);
    if (n.buckets.length === 1) throw new Error('A plan must keep at least one bucket.');
    if (!n.buckets.some(b => b.id === id)) throw new Error('Bucket not found.');
    const fallback = n.buckets.find(b => b.id !== id);
    n.tasks.forEach(t => {
      if (t.bucketId === id) t.bucketId = fallback.id;
    });
    n.buckets = n.buckets.filter(b => b.id !== id);
    n.updatedAt = stamp(opts.now);
    return n;
  }
  function normalizeTask(input, buckets) {
    const title = required(input.title, 'task title'),
      bucketId = input.bucketId || buckets[0]?.id;
    if (!buckets.some(b => b.id === bucketId)) throw new Error('Choose a bucket in this plan.');
    const priority = input.priority || 'normal',
      progress = input.progress || 'not-started';
    if (!PRIORITIES.has(priority)) throw new Error('Choose low, normal or high priority.');
    if (!PROGRESS.has(progress)) throw new Error('Choose a supported progress state.');
    const startDate = date(input.startDate),
      dueDate = date(input.dueDate);
    if (startDate && dueDate && startDate > dueDate) throw new Error('A task cannot start after it is due.');
    return {
      title,
      bucketId,
      priority,
      progress,
      startDate,
      dueDate,
      description: String(input.description ?? ''),
      assignedTo: String(input.assignedTo ?? '').trim(),
      labels: Array.isArray(input.labels)
        ? [
            ...new Set(
              input.labels
                .map(String)
                .map(v => v.trim())
                .filter(Boolean)
            )
          ]
        : []
    };
  }
  function addTask(plan, input = {}, opts = {}) {
    const n = clone(plan),
      now = stamp(opts.now);
    const task = work.tidy({ id: opts.id || makeId('task'), ...work.pick(input), ...normalizeTask(input, n.buckets), createdAt: now, updatedAt: now }, n);
    n.tasks.push(task);
    n.updatedAt = now;
    return work.afterChange(n, task, task, now.slice(0, 10));
  }
  function updateTask(plan, id, patch = {}, opts = {}) {
    const n = clone(plan),
      i = n.tasks.findIndex(t => t.id === id);
    if (i < 0) throw new Error('Task not found.');
    const now = stamp(opts.now),
      before = n.tasks[i],
      task = work.tidy({ ...before, ...work.pick(patch), ...normalizeTask({ ...before, ...patch }, n.buckets), updatedAt: now }, n);
    n.tasks[i] = task;
    n.updatedAt = now;
    return work.afterChange(n, before, task, opts.today || now.slice(0, 10));
  }
  function deleteTask(plan, id, opts = {}) {
    const n = clone(plan);
    n.tasks = n.tasks.filter(t => t.id !== id);
    n.tasks.forEach(t => {
      if (!t.waits) return;
      t.waits = t.waits.filter(other => other !== id);
      if (!t.waits.length) delete t.waits;
    });
    n.updatedAt = stamp(opts.now);
    return n;
  }
  // Everything a search looks through, as one text. The Rust search and the JavaScript search both use it.
  function searchText(plan, task) {
    return [
      task.title,
      task.description,
      task.assignedTo,
      ...(task.labels || []).map(l => work.labelName(plan, l)),
      ...Object.values(task.fields || {}),
      ...(task.steps || []).map(s => s.text),
      ...(task.comments || []).map(c => c.text),
      ...(task.files || []).map(f => f.name)
    ].join(' ');
  }
  function filterTasks(plan, options = {}, matchedTaskIds) {
    const q = String(options.query || '')
      .toLowerCase()
      .trim();
    const matched = Array.isArray(matchedTaskIds) ? new Set(matchedTaskIds) : null;
    return plan.tasks.filter(
      t =>
        (!options.bucketId || t.bucketId === options.bucketId) &&
        (!options.progress || t.progress === options.progress) &&
        (!options.priority || t.priority === options.priority) &&
        (!options.label || (t.labels || []).includes(options.label)) &&
        (!q || (matched ? matched.has(t.id) : searchText(plan, t).toLowerCase().includes(q)))
    );
  }
  // Another due day takes the start along, so a task keeps its length.
  function moveTask(plan, id, dueDate, opts = {}) {
    const task = plan.tasks.find(t => t.id === id);
    if (!task) throw new Error('Task not found.');
    if (!dueDate) return updateTask(plan, id, { startDate: '', dueDate: '' }, opts);
    if (!task.startDate || !task.dueDate) return updateTask(plan, id, { startDate: '', dueDate }, opts);
    const day = v => Date.parse(v + 'T00:00:00Z');
    const startDate = new Date(day(task.startDate) + day(date(dueDate)) - day(task.dueDate)).toISOString().slice(0, 10);
    return updateTask(plan, id, { startDate, dueDate }, opts);
  }
  function inTask(plan, id, opts, change) {
    const n = clone(plan),
      i = n.tasks.findIndex(t => t.id === id);
    if (i < 0) throw new Error('Task not found.');
    n.tasks[i] = { ...n.tasks[i], ...change(n.tasks[i]), updatedAt: stamp(opts.now) };
    n.updatedAt = stamp(opts.now);
    return n;
  }
  const words = (value, what, most) => {
    const text = String(value ?? '')
      .trim()
      .slice(0, most);
    if (!text) throw new Error('Write ' + what + ' first.');
    return text;
  };
  const addStep = (plan, id, text, opts = {}) =>
    inTask(plan, id, opts, t => ({ steps: [...(t.steps || []), { id: opts.id || makeId('step'), text: words(text, 'the item', 240), done: false }] }));
  const updateStep = (plan, id, stepId, patch, opts = {}) =>
    inTask(plan, id, opts, t => ({
      steps: (t.steps || []).map(s =>
        s.id !== stepId
          ? s
          : {
              ...s,
              ...(patch.text === undefined ? {} : { text: words(patch.text, 'the item', 240) }),
              ...(patch.done === undefined ? {} : { done: patch.done === true })
            }
      )
    }));
  const removeStep = (plan, id, stepId, opts = {}) => inTask(plan, id, opts, t => ({ steps: (t.steps || []).filter(s => s.id !== stepId) }));
  const moveStep = (plan, id, stepId, by, opts = {}) =>
    inTask(plan, id, opts, t => {
      const steps = [...(t.steps || [])],
        from = steps.findIndex(s => s.id === stepId);
      if (from >= 0 && steps[from + by]) steps.splice(from + by, 0, ...steps.splice(from, 1));
      return { steps };
    });
  const stepCount = task => ({ done: (task.steps || []).filter(s => s.done).length, all: (task.steps || []).length });
  const addComment = (plan, id, text, opts = {}) =>
    inTask(plan, id, opts, t => ({
      comments: [...(t.comments || []), { id: opts.id || makeId('comment'), text: words(text, 'a comment', 4000), at: stamp(opts.now) }]
    }));
  const deleteComment = (plan, id, commentId, opts = {}) => inTask(plan, id, opts, t => ({ comments: (t.comments || []).filter(c => c.id !== commentId) }));
  const addFiles = (plan, id, files, opts = {}) => inTask(plan, id, opts, t => ({ files: [...(t.files || []), ...files] }));
  const removeFile = (plan, id, fileId, opts = {}) => inTask(plan, id, opts, t => ({ files: (t.files || []).filter(f => f.id !== fileId) }));
  const filesIn = plans => plans.flatMap(p => p.tasks.flatMap(t => (t.files || []).map(f => f.id)));
  const { renameLabel, addField, updateField, deleteField, addSprint, updateSprint, deleteSprint, carryOver } = work;
  const api = {
    renameLabel,
    addField,
    updateField,
    deleteField,
    addSprint,
    updateSprint,
    deleteSprint,
    carryOver,
    moveTask,
    addStep,
    updateStep,
    removeStep,
    moveStep,
    stepCount,
    addComment,
    deleteComment,
    addFiles,
    removeFile,
    filesIn,
    createPlan,
    updatePlan,
    addBucket,
    renameBucket,
    deleteBucket,
    addTask,
    updateTask,
    deleteTask,
    searchText,
    filterTasks
  };
  if (typeof window !== 'undefined') window.BrightdeskPlannerService = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
