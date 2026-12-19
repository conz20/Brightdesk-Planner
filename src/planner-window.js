// The separate Brightdesk Planner window: command row, plans, board, grid and task pane.
(() => {
  'use strict';

  const frame = window.BrightdeskFrame;
  const { bar, make } = frame;
  const $ = id => document.getElementById(id);
  const ui = () => window.BrightdeskPlannerUI;
  const PROGRESS = {
    'not-started': 'Not started',
    'in-progress': 'In progress',
    completed: 'Completed'
  };
  let pane = null;
  let view = 'board';
  let month = '';
  let scale = 'weeks';
  let details = null;

  const readDate = value =>
    new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short'
    });
  const today = () => new Date().toLocaleDateString('en-CA');
  const initials = name =>
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(word => word[0].toUpperCase())
      .join('');

  async function newPlan() {
    const name = await frame.ask('Name of the new plan', '', {
      action: 'Create'
    });
    if (!name?.trim()) return;
    $('planner-new-name').value = name;
    $('planner-new-plan').requestSubmit();
  }

  async function newBucket() {
    if (!ui().current()) return void newPlan();
    const name = await frame.ask('Name of the new bucket', '', {
      action: 'Add'
    });
    if (!name?.trim()) return;
    $('planner-bucket-name').value = name;
    $('planner-new-bucket').requestSubmit();
  }

  // One form adds a task, or changes the chosen one.
  function openTask(task, bucketId, dueDate) {
    if (!ui().current()) return void newPlan();
    const form = $('planner-new-task');
    form.reset();
    form.dataset.taskId = task?.id || '';
    if (bucketId) $('planner-task-bucket').value = bucketId;
    if (dueDate) $('planner-task-due').value = dueDate;
    if (task) {
      $('planner-task-title').value = task.title;
      $('planner-task-description').value = task.description || '';
      $('planner-task-bucket').value = task.bucketId;
      $('planner-task-priority').value = task.priority;
      $('planner-task-progress').value = task.progress;
      $('planner-task-start').value = task.startDate || '';
      $('planner-task-due').value = task.dueDate || '';
      $('planner-task-assignee').value = task.assignedTo || '';
    }
    form.querySelector('[type="submit"]').textContent = task ? 'Save task' : 'Add task';
    details.show(task?.id);
    pane.show('task', task ? 'Task details' : 'New task');
  }

  function arrangeCard(card, task) {
    const done = task.progress === 'completed';
    const check = make(
      'button',
      {
        type: 'button',
        className: 'planner-check',
        title: done ? 'Mark as not started' : 'Mark as completed'
      },
      done ? [frame.icon('check', 13)] : []
    );
    check.setAttribute('aria-label', `${check.title}: ${task.title}`);
    check.setAttribute('aria-pressed', String(done));
    check.addEventListener('click', event => {
      event.stopPropagation();
      ui().updateTask(task.id, {
        progress: done ? 'not-started' : 'completed'
      });
    });
    const title = card.querySelector('b');
    title.before(check);
    card.classList.toggle('is-done', done);
    if (task.priority !== 'normal')
      card.prepend(
        make('span', {
          className: `bd-pill is-${task.priority === 'high' ? 'red' : 'grey'}`,
          text: task.priority === 'high' ? 'High priority' : 'Low priority'
        })
      );
    const meta = card.querySelector('small');
    meta.replaceChildren(
      make('span', {
        className: task.dueDate && !done && task.dueDate < today() ? 'is-late' : '',
        text:
          task.startDate && task.dueDate && task.startDate !== task.dueDate
            ? `${readDate(task.startDate)} – ${readDate(task.dueDate)}`
            : task.dueDate
              ? readDate(task.dueDate)
              : task.startDate
                ? `Starts ${readDate(task.startDate)}`
                : 'No date'
      })
    );
    const { done: ticked, all } = window.BrightdeskPlannerService.stepCount(task);
    for (const [drawing, text, caption] of [
      ['check', all ? `${ticked}/${all}` : '', 'Checklist'],
      ['attach', task.files?.length || '', 'Attachments'],
      ['comment', task.comments?.length || '', 'Comments']
    ])
      if (text) meta.append(make('span', { className: 'planner-mark', title: caption }, [frame.icon(drawing, 13), String(text)]));
    if (task.progress === 'in-progress') meta.append(make('span', { text: 'In progress' }));
    if (task.assignedTo) {
      const face = make('span', {
        className: 'planner-face',
        text: initials(task.assignedTo),
        title: task.assignedTo
      });
      face.setAttribute('aria-label', `Assigned to ${task.assignedTo}`);
      meta.append(face);
    }
    card.tabIndex = 0;
    card.draggable = true;
    card.addEventListener('dragstart', event => event.dataTransfer.setData('application/x-brightdesk-task', task.id));
    card.addEventListener('click', event => {
      if (!event.target.closest('button, select')) openTask(task);
    });
    card.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target === card) openTask(task);
    });
  }

  function openGrid(plan) {
    const shown = new Set([...document.querySelectorAll('.planner-task-card')].map(card => card.dataset.taskId));
    const table = make('table', { className: 'planner-grid' }, [
      make('thead', {}, [
        make(
          'tr',
          {},
          ['Task', 'Bucket', 'Progress', 'Priority', 'Start', 'Due', 'Checklist', 'Assigned to'].map(text => make('th', { text }))
        )
      ])
    ]);
    const body = table.createTBody();
    plan.tasks
      .filter(task => shown.has(task.id))
      .forEach(task => {
        const row = body.insertRow();
        const bucket = plan.buckets.find(item => item.id === task.bucketId)?.name || '';
        const steps = window.BrightdeskPlannerService.stepCount(task);
        [
          task.title,
          bucket,
          PROGRESS[task.progress],
          task.priority,
          task.startDate ? readDate(task.startDate) : '',
          task.dueDate ? readDate(task.dueDate) : '',
          steps.all ? `${steps.done} of ${steps.all}` : '',
          task.assignedTo || ''
        ].forEach(text => row.append(make('td', { text })));
        row.addEventListener('click', () => openTask(task));
      });
    return make('div', { className: 'planner-grid-wrap' }, [table]);
  }

  function openSchedule(plan) {
    month ||= today().slice(0, 7);
    const shown = new Set([...document.querySelectorAll('.planner-task-card')].map(card => card.dataset.taskId));
    return window.BrightdeskPlannerViews.drawSchedule({
      tasks: plan.tasks.filter(task => shown.has(task.id)),
      today: today(),
      month,
      make,
      openTask,
      newTask: date => openTask(null, undefined, date),
      moveTask: (id, dueDate) => plan.tasks.some(task => task.id === id) && ui().change((service, now) => service.moveTask(now, id, dueDate)),
      showMonth: value => {
        month = value;
        ui().render();
      }
    });
  }

  // Drawing again keeps the place on the timeline and the bar that is in use.
  function openTimeline(plan) {
    const before = document.querySelector('.planner-line-scroll');
    const place =
      before && before.dataset.scale === scale && before.dataset.plan === plan.id ? [before.scrollLeft, before.scrollTop, before.dataset.from] : null;
    const focused = document.activeElement?.closest('.planner-line')?.dataset.taskId;
    const shown = new Set([...document.querySelectorAll('.planner-task-card')].map(card => card.dataset.taskId));
    const timeline = window.BrightdeskPlannerTimeline;
    window.BrightdeskPlannerViews.addStyles();
    const tasks = plan.tasks.filter(task => shown.has(task.id));
    const { from } = timeline.rangeOf(timeline.barsOf(tasks).bars, today());
    const { box, scroll, showToday } = timeline.draw({
      plan,
      tasks,
      today: today(),
      scale,
      make,
      stateOf: window.BrightdeskPlannerViews.stateOf,
      readDate,
      openTask,
      changeTask: (id, dates) => ui().updateTask(id, dates),
      setScale: id => {
        scale = id;
        ui().render();
      }
    });
    Object.assign(scroll.dataset, { scale, plan: plan.id, from });
    return {
      box,
      settle() {
        if (!place) return showToday();
        // New days at the start push everything along, so the view moves with them.
        const width = timeline.SCALES.find(([id]) => id === scale)[2];
        scroll.scrollTo(place[0] + timeline.daysBetween(from, place[2]) * width, place[1]);
        if (focused) scroll.querySelector(`[data-task-id="${CSS.escape(focused)}"].planner-line`)?.focus({ preventScroll: true });
        return undefined;
      }
    };
  }

  function arrange() {
    document.querySelectorAll('#planner-wrap .planner-side-item').forEach(item => item.classList.add('bd-side-item'));
    const planNow = ui().current();
    if (details && !pane.isOpen('task')) details.show('');
    const lines = view === 'timeline' && planNow ? openTimeline(planNow) : null;
    document.querySelector(':is(.planner-grid-wrap, .planner-charts, .planner-schedule, .planner-timeline)')?.remove();
    document.querySelectorAll('[data-planner-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.plannerView === view)));
    const plan = ui().current();
    if (!plan) return;
    document.querySelectorAll('.planner-column').forEach(column => {
      const add = make('button', { type: 'button', className: 'planner-add' }, [frame.icon('plus', 15), 'Add task']);
      add.addEventListener('click', () => openTask(null, column.dataset.bucketId));
      column.querySelector('header').after(add);
      column.addEventListener('dragover', event => {
        if (event.dataTransfer.types.includes('application/x-brightdesk-task')) event.preventDefault();
      });
      column.addEventListener('drop', event => {
        const id = event.dataTransfer.getData('application/x-brightdesk-task');
        if (!id) return;
        event.preventDefault();
        ui().updateTask(id, { bucketId: column.dataset.bucketId });
      });
    });
    document.querySelectorAll('.planner-task-card').forEach(card => {
      const task = plan.tasks.find(item => item.id === card.dataset.taskId);
      if (task) arrangeCard(card, task);
    });
    $('planner-board').hidden = view !== 'board';
    // Charts count the whole plan, so the filters are put away.
    document.querySelector('.planner-tools').hidden = view === 'charts';
    if (view === 'grid') $('planner-board').after(openGrid(plan));
    if (view === 'charts') $('planner-board').after(window.BrightdeskPlannerViews.drawCharts(plan, today(), make));
    if (view === 'schedule') $('planner-board').after(openSchedule(plan));
    if (lines) {
      $('planner-board').after(lines.box);
      lines.settle();
    }
  }

  const taskRows = plan =>
    plan.tasks.map(task => [
      task.title,
      plan.buckets.find(item => item.id === task.bucketId)?.name || '',
      PROGRESS[task.progress],
      task.priority,
      task.startDate || '',
      task.dueDate || '',
      (task.steps || []).map(step => `${step.done ? '[x]' : '[ ]'} ${step.text}`).join('\n'),
      task.assignedTo || ''
    ]);
  const HEADINGS = ['Task', 'Bucket', 'Progress', 'Priority', 'Start', 'Due', 'Checklist', 'Assigned to'];
  const saveCsv = () => ui().current() && frame.saveCsv(ui().current().title, [HEADINGS, ...taskRows(ui().current())]);

  function start() {
    const panel = $('planner-wrap');
    panel.classList.add('bd-panel');
    panel.querySelector('.planner-sidebar').classList.add('bd-side');
    panel.querySelector('.planner-sidebar b').textContent = 'My plans';
    pane = frame.addPane(panel);
    details = window.BrightdeskPlannerDetails.create({ frame, ui });
    pane.add('task', make('div', {}, [$('planner-new-task'), details.part]));
    $('planner-new-task').addEventListener('submit', () => setTimeout(() => $('planner-task-title').value || pane.hide()));
    const views = make('div', { className: 'planner-views' });
    [
      ['board', 'board', 'Board'],
      ['grid', 'table', 'Grid'],
      ['schedule', 'calendar', 'Schedule'],
      ['timeline', 'timeline', 'Timeline'],
      ['charts', 'database', 'Charts']
    ].forEach(([id, icon, caption]) => {
      const button = make('button', { type: 'button' }, [frame.icon(icon, 16), caption]);
      button.dataset.plannerView = id;
      button.addEventListener('click', () => {
        view = id;
        ui().render();
      });
      views.append(button);
    });
    panel.querySelector('.planner-heading > div').after(views);
    frame.start({
      id: 'planner',
      layout: 'bar',
      productName: 'Brightdesk Planner',
      files: false,
      searchBox: 'planner-search',
      statusFrom: 'planner-status',
      create: [{ caption: 'New plan', drawing: 'pages', pick: newPlan }],
      exportCaption: 'Save this plan as CSV…',
      exportFile: saveCsv,
      read: () => ui().read(),
      write: () => ui().write(),
      restore: text => ui().restore(text),
      subject: () => ui().current()?.title || 'Plans',
      emailText: () => {
        const plan = ui().current();
        if (!plan) return '';
        return plan.buckets
          .map(bucket =>
            [
              bucket.name,
              ...plan.tasks
                .filter(task => task.bucketId === bucket.id)
                .map(
                  task =>
                    `- ${task.title} (${[PROGRESS[task.progress], task.dueDate && `due ${readDate(task.dueDate)}`, task.assignedTo].filter(Boolean).join(', ')})`
                )
            ].join('\n')
          )
          .join('\n\n');
      },
      printed: () => {
        const plan = ui().current();
        return plan ? [make('h1', { text: plan.title }), frame.printTable(HEADINGS, taskRows(plan))] : [make('h1', { text: 'Plans' })];
      },
      tabs: () => window.BrightdeskProductWindow.tabs,
      currentTab: () => 'home',
      openTab: () => {},
      renderRibbon: () => renderToolbar()
    });
  }

  window.BrightdeskProductWindow = Object.freeze({
    start,
    arrange,
    tabs: [['home', 'Home']],
    renderRibbon(toolbar) {
      bar(toolbar, 'plus', 'Add task', () => openTask()).classList.add('is-main');
      bar(toolbar, 'bucket', 'Add bucket', () => void newBucket());
      bar(toolbar, 'board', 'New plan', () => void newPlan());
      bar(toolbar, 'rename', 'Rename plan', () => $('planner-rename').click());
      bar(toolbar, 'table', 'Export', saveCsv, {
        hint: 'Save this plan as a file that spreadsheets can open'
      });
      window.BrightdeskDictation.addTool(toolbar, undefined, 'small');
      frame.addAppearanceMenu(toolbar);
    }
  });
})();
