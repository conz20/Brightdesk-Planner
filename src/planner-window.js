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
  let isCritical = false;
  const work = window.BrightdeskPlannerWork;
  const more = window.BrightdeskPlannerTaskMore;
  const parts = window.BrightdeskPlannerParts;
  const insight = window.BrightdeskPlannerInsight;
  let portfolio = '';
  let baseline = '';
  const folded = new Set();
  const tintOf = task => insight.colourOf(ui().current(), task, today());
  // True for a day off, or the name of the holiday.
  const freeDay = date => {
    const plan = ui().current();
    return plan.calendar && !work.isWorkday(plan, date) ? work.holidayOn(plan, date)?.name || true : '';
  };
  function showPortfolio(name) {
    portfolio = name;
    pane?.hide();
    ui().render();
  }
  const dialogs = window.BrightdeskPlannerDialogs;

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

  const newPlan = () => dialogs.newPlan(plan => ui().add(plan));
  // With a plan open: what needs one. Without one, a plan comes first.
  const withPlan = action => () => (ui().current() ? action(ui().current()) : newPlan());

  async function newBucket() {
    if (!ui().current()) return newPlan();
    const name = await frame.ask('Name of the new bucket', '', {
      action: 'Add'
    });
    if (!name?.trim()) return;
    $('planner-bucket-name').value = name;
    $('planner-new-bucket').requestSubmit();
  }

  // One form adds a task, or changes the chosen one.
  function openTask(task, bucketId, dueDate) {
    if (!ui().current()) return newPlan();
    const form = $('planner-new-task');
    form.reset();
    for (const id of ['planner-task-start', 'planner-task-due']) $(id).disabled = false;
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

  // The right-click menu of a bucket heading. Delete asks the same question as the bucket's own delete button.
  function openBucketMenu(event, bucketId) {
    event.preventDefault();
    const plan = ui().current();
    const bucket = plan?.buckets.find(item => item.id === bucketId);
    if (!bucket) return null;
    const point = { getBoundingClientRect: () => ({ left: event.clientX, bottom: event.clientY }) };
    const rename = async () => {
      const name = await frame.ask('Bucket name', bucket.name, { action: 'Rename' });
      if (name === null || !name.trim() || name.trim() === bucket.name) return;
      ui().change((service, now) => service.renameBucket(now, bucketId, name));
    };
    return frame.menu(point, bucket.name, [
      { caption: 'Add task', pick: () => openTask(null, bucketId) },
      { caption: 'Rename bucket…', pick: () => void rename() },
      ...(plan.buckets.length > 1
        ? [
            {
              caption: 'Delete bucket',
              pick: () => {
                if (!window.confirm('Delete this bucket and move its tasks to another bucket?')) return;
                ui().change((service, now) => service.deleteBucket(now, bucketId));
              }
            }
          ]
        : [])
    ], 'planner-bucket-menu');
  }

  // The right-click menu of a task card, with the quick changes of its details.
  function openCardMenu(event, task) {
    event.preventDefault();
    const plan = ui().current();
    if (!plan) return null;
    const point = { getBoundingClientRect: () => ({ left: event.clientX, bottom: event.clientY }) };
    const set = patch => ui().updateTask(task.id, patch);
    const done = task.progress === 'completed';
    const priorities = [
      ['high', 'High priority'],
      ['normal', 'Normal priority'],
      ['low', 'Low priority']
    ];
    const buckets = plan.buckets.filter(bucket => bucket.id !== task.bucketId);
    return frame.menu(point, task.title, [
      { caption: 'Open', pick: () => openTask(task) },
      { caption: done ? 'Mark as not started' : 'Mark as completed', pick: () => set({ progress: done ? 'not-started' : 'completed' }) },
      ...(task.progress === 'not-started' ? [{ caption: 'Mark as in progress', pick: () => set({ progress: 'in-progress' }) }] : []),
      ...priorities.map(([priority, caption]) => ({ caption, current: task.priority === priority, pick: () => set({ priority }) })),
      ...(buckets.length
        ? [
            {
              caption: 'Move to bucket…',
              pick: () =>
                frame.menu(
                  point,
                  'Move to bucket…',
                  buckets.map(bucket => ({ caption: bucket.name, own: true, pick: () => set({ bucketId: bucket.id }) }))
                )
            }
          ]
        : []),
      {
        caption: 'Delete task',
        pick: () => {
          if (!window.confirm(window.BrightdeskPlannerWork.isParent(plan, task.id) ? 'Delete this task? Its subtasks are kept.' : 'Delete this task?')) return;
          ui().change((service, now) => service.deleteTask(now, task.id));
        }
      }
    ], 'planner-card-menu');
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
    const labels = more.labels(ui().current(), task);
    if (labels.length) card.prepend(make('div', { className: 'planner-labels' }, labels));
    card.classList.toggle('is-done', done);
    const tint = tintOf(task);
    if (tint) card.classList.add('is-tinted', `is-${tint}`);
    card.classList.toggle('is-chosen', parts.chosen.has(task.id));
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
    meta.append(...more.marks(ui().current(), task));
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
      if (event.target.closest('button, select')) return;
      if (!event.ctrlKey && !event.metaKey) return openTask(task);
      parts.toggle(task.id);
      ui().render();
    });
    card.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target === card) openTask(task);
    });
    card.addEventListener('contextmenu', event => openCardMenu(event, task));
  }

  function openGrid(plan) {
    const shown = new Set([...document.querySelectorAll('.planner-task-card')].map(card => card.dataset.taskId));
    const table = make('table', { className: 'planner-grid' }, [
      make('thead', {}, [
        make(
          'tr',
          {},
          [...HEADINGS, ...moreHeadings(plan)].map(text => make('th', { text }))
        )
      ])
    ]);
    const body = table.createTBody();
    const tasks = plan.tasks.filter(task => shown.has(task.id));
    const every = make('input', { type: 'checkbox', checked: tasks.length > 0 && parts.chosen.size === tasks.length });
    every.indeterminate = parts.chosen.size > 0 && !every.checked;
    every.setAttribute('aria-label', 'Choose every task on show');
    every.addEventListener('change', () => {
      parts.chosen.clear();
      if (every.checked) tasks.forEach(task => parts.chosen.add(task.id));
      ui().render();
    });
    table.tHead.rows[0].cells[0].prepend(every);
    work
      .outline(plan, tasks)
      .filter(({ task }) => !work.above(plan, task).some(other => folded.has(other.id) && shown.has(other.id)))
      .forEach(({ task, depth, hasInside }) => {
        const row = body.insertRow();
        row.dataset.taskId = task.id;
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
        moreCells(plan, task, readDate).forEach(text => row.append(make('td', { text })));
        row.cells[0].append(...more.labels(plan, task));
        const tint = tintOf(task);
        if (tint) row.classList.add('is-tinted', `is-${tint}`);
        row.classList.toggle('is-chosen', parts.chosen.has(task.id));
        const tick = make('input', { type: 'checkbox', checked: parts.chosen.has(task.id) });
        tick.setAttribute('aria-label', `Choose ${task.title}`);
        tick.addEventListener('click', event => event.stopPropagation());
        tick.addEventListener('change', () => {
          parts.toggle(task.id);
          ui().render();
        });
        const fold = make('button', { type: 'button', className: 'planner-fold', hidden: !hasInside, text: folded.has(task.id) ? '+' : '–' });
        fold.setAttribute('aria-expanded', String(!folded.has(task.id)));
        fold.setAttribute('aria-label', `Subtasks of ${task.title}`);
        fold.addEventListener('click', event => {
          event.stopPropagation();
          if (!folded.delete(task.id)) folded.add(task.id);
          ui().render();
        });
        const indent = make('span', { className: 'planner-indent' });
        indent.style.width = `${depth * 20 + (hasInside ? 0 : 22)}px`;
        row.cells[0].prepend(tick, indent, fold);
        if (hasInside) row.cells[0].classList.add('is-group');
        row.addEventListener('click', () => openTask(task));
      });
    return make('div', { className: 'planner-grid-wrap' }, [table]);
  }

  // Columns that are only there when the plan uses them.
  const usesRepeat = plan => plan.tasks.some(task => task.repeat);
  const usesWaits = plan => plan.tasks.some(task => task.waits);
  const uses = (plan, key) => plan.tasks.some(task => task[key]);
  const moreHeadings = plan => [
    ...(uses(plan, 'effort') ? ['Effort (hours)'] : []),
    ...(uses(plan, 'parent') ? ['Part of'] : []),
    ...(plan.goals?.length ? ['Goals'] : []),
    ...(usesRepeat(plan) ? ['Repeats'] : []),
    ...(usesWaits(plan) ? ['Waits for'] : []),
    ...(plan.sprints?.length ? ['Sprint'] : []),
    ...(plan.fields || []).map(field => field.name)
  ];
  const moreCells = (plan, task, dateText) => [
    ...(uses(plan, 'effort') ? [task.effort ? String(Math.round(task.effort * 100) / 100) : ''] : []),
    ...(uses(plan, 'parent') ? [plan.tasks.find(other => other.id === task.parent)?.title || ''] : []),
    ...(plan.goals?.length ? [(task.goals || []).map(id => plan.goals.find(goal => goal.id === id)?.name).join(', ')] : []),
    ...(usesRepeat(plan) ? [task.repeat ? work.repeatText(task.repeat) : ''] : []),
    ...(usesWaits(plan) ? [(task.waits || []).map(id => plan.tasks.find(other => other.id === id)?.title).join(', ')] : []),
    ...(plan.sprints?.length ? [plan.sprints.find(sprint => sprint.id === task.sprintId)?.name || ''] : []),
    ...(plan.fields || []).map(field => {
      const value = task.fields?.[field.id];
      return field.type === 'date' && value ? dateText(value) : work.fieldText(field, value);
    })
  ];
  // Says why a task did not stay where it was put.
  function changeDates(id, dates) {
    ui().updateTask(id, dates);
    const task = ui()
      .current()
      .tasks.find(item => item.id === id);
    if (task && dates.dueDate && task.dueDate !== dates.dueDate) frame.showMessage('This task waits for another one, so it begins after it');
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
      freeDay,
      tint: tintOf,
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
      changeTask: changeDates,
      colourOf: tintOf,
      isFree: plan.calendar ? freeDay : null,
      ghosts: new Map(Object.entries((plan.baselines || []).find(item => item.id === baseline)?.tasks || {})),
      // Subtasks stand under their task, which is drawn as a bracket over them.
      rowsOf: bars => {
        const byId = new Map(bars.map(bar => [bar.task.id, bar]));
        return work
          .outline(
            plan,
            bars.map(bar => bar.task)
          )
          .map(({ task, depth, hasInside }) => ({ ...byId.get(task.id), depth, isGroup: hasInside }));
      },
      tools: [baselineButton()],
      slacks: isCritical ? work.slackOf(plan) : null,
      showCritical: is => {
        isCritical = is;
        ui().render();
      },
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

  function baselineButton() {
    const button = make('button', {
      type: 'button',
      className: 'planner-critical',
      text: 'Baselines…',
      title: 'Keep the plan as it is now, and see later what moved'
    });
    button.setAttribute('aria-pressed', String((ui().current().baselines || []).some(item => item.id === baseline)));
    button.addEventListener('click', openBaselines);
    return button;
  }
  function openBaselines() {
    parts.openBaselines(ui(), {
      shown: baseline,
      show: id => {
        baseline = id;
        if (id) view = 'timeline';
        ui().render();
      }
    });
  }
  // The portfolios stand under the plans in the list at the side.
  function arrangePortfolios() {
    document.querySelectorAll('.planner-portfolio, .planner-side-portfolios').forEach(part => part.remove());
    const names = insight.portfolios(ui().plans());
    if (!names.includes(portfolio)) portfolio = '';
    document.querySelectorAll('#planner-sidebar-items .planner-side-item').forEach(item => {
      item.addEventListener('click', () => (portfolio = ''), true);
      if (portfolio) item.classList.remove('active');
    });
    if (names.length)
      $('planner-sidebar-items').after(
        make('div', { className: 'planner-side-portfolios' }, [
          make('b', { text: 'Portfolios' }),
          ...names.map(name => {
            const item = make('button', { type: 'button', className: `planner-side-item bd-side-item${name === portfolio ? ' active' : ''}`, text: name });
            item.addEventListener('click', () => showPortfolio(name));
            return item;
          })
        ])
      );
    if (!portfolio) return;
    $('planner-detail').hidden = true;
    $('planner-detail').after(parts.drawPortfolio({ name: portfolio, ui: ui(), show: showPortfolio }));
  }

  function arrange() {
    arrangePortfolios();
    document.querySelectorAll('#planner-wrap .planner-side-item').forEach(item => item.classList.add('bd-side-item'));
    const planNow = ui().current();
    if (details && !pane.isOpen('task')) details.show('');
    const lines = view === 'timeline' && planNow ? openTimeline(planNow) : null;
    $('planner-detail')
      .querySelectorAll(
        ':scope > :is(.planner-grid-wrap, .planner-charts, .planner-schedule, .planner-timeline, .planner-sprints, .planner-people, .planner-chosen)'
      )
      .forEach(part => part.remove());
    document.querySelectorAll('[data-planner-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.plannerView === view)));
    const plan = ui().current();
    if (!plan) return;
    document.querySelectorAll('.planner-column').forEach(column => {
      const add = make('button', { type: 'button', className: 'planner-add' }, [frame.icon('plus', 15), 'Add task']);
      add.addEventListener('click', () => openTask(null, column.dataset.bucketId));
      column.querySelector('header').after(add);
      column.querySelector('header').addEventListener('contextmenu', event => openBucketMenu(event, column.dataset.bucketId));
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
    const onShow = new Set([...document.querySelectorAll('.planner-task-card')].map(card => card.dataset.taskId));
    parts.follow(plan, onShow);
    document.querySelectorAll('.planner-task-card').forEach(card => {
      const task = plan.tasks.find(item => item.id === card.dataset.taskId);
      if (task) arrangeCard(card, task);
    });
    $('planner-board').hidden = view !== 'board';
    // Charts count the whole plan, so the filters are put away.
    document.querySelector('.planner-tools').hidden = ['charts', 'goals'].includes(view);
    if (view === 'grid') $('planner-board').after(openGrid(plan));
    if (view === 'charts') $('planner-board').after(window.BrightdeskPlannerViews.drawCharts(plan, today(), make, [parts.drawBurndown({ plan, ui: ui() })]));
    const some = { plan, tasks: plan.tasks.filter(task => onShow.has(task.id)), ui: ui(), openTask, readDay: readDate };
    if (view === 'people') $('planner-board').after(parts.drawPeople(some));
    if (view === 'goals') $('planner-board').after(parts.drawGoals(some));
    const bar = parts.chosenBar(ui());
    if (bar && ['board', 'grid'].includes(view)) $('planner-board').before(bar);
    if (view === 'sprints') {
      const shown = new Set([...document.querySelectorAll('.planner-task-card')].map(card => card.dataset.taskId));
      $('planner-board').after(
        window.BrightdeskPlannerSprints.draw({
          plan,
          tasks: plan.tasks.filter(task => shown.has(task.id)),
          today: today(),
          frame,
          readDate,
          openTask,
          ui: ui(),
          editSprint: sprint => dialogs.editSprint(ui(), sprint)
        })
      );
    }
    if (view === 'schedule') $('planner-board').after(openSchedule(plan));
    if (lines) {
      $('planner-board').after(lines.box);
      lines.settle();
    }
  }

  const taskRows = (plan, tasks = plan.tasks) =>
    tasks.map(task => [
      task.title,
      plan.buckets.find(item => item.id === task.bucketId)?.name || '',
      PROGRESS[task.progress],
      task.priority,
      task.startDate || '',
      task.dueDate || '',
      (task.steps || []).map(step => `${step.done ? '[x]' : '[ ]'} ${step.text}`).join('\n'),
      task.assignedTo || '',
      (task.labels || []).map(id => work.labelName(plan, id)).join(', '),
      ...moreCells(plan, task, date => date)
    ]);
  const HEADINGS = ['Task', 'Bucket', 'Progress', 'Priority', 'Start', 'Due', 'Checklist', 'Assigned to'];
  const allHeadings = plan => [...HEADINGS, 'Labels', ...moreHeadings(plan)];
  const saveCsv = () => ui().current() && frame.saveCsv(ui().current().title, [allHeadings(ui().current()), ...taskRows(ui().current())]);

  function start() {
    const panel = $('planner-wrap');
    panel.classList.add('bd-panel');
    panel.querySelector('.planner-sidebar').classList.add('bd-side');
    panel.querySelector('.planner-sidebar b').textContent = 'My plans';
    pane = frame.addPane(panel);
    details = window.BrightdeskPlannerDetails.create({
      frame,
      ui,
      openTask,
      openLabels: () => dialogs.nameLabels(ui()),
      openFields: () => dialogs.editFields(ui()),
      // Another task can move this one, so the boxes above follow.
      onTask: task => {
        if ($('planner-new-task').dataset.taskId !== task.id) return;
        for (const id of ['planner-task-start', 'planner-task-due']) $(id).disabled = work.isParent(ui().current(), task.id);
        $('planner-task-progress').value = task.progress;
        $('planner-task-start').value = task.startDate || '';
        $('planner-task-due').value = task.dueDate || '';
      }
    });
    pane.add('task', make('div', {}, [$('planner-new-task'), details.part]));
    $('planner-new-task').addEventListener('submit', () => setTimeout(() => $('planner-task-title').value || pane.hide()));
    const views = make('div', { className: 'planner-views' });
    [
      ['board', 'board', 'Board'],
      ['grid', 'table', 'Grid'],
      ['schedule', 'calendar', 'Schedule'],
      ['timeline', 'timeline', 'Timeline'],
      ['sprints', 'sprint', 'Sprints'],
      ['people', 'people', 'People'],
      ['goals', 'goal', 'Goals'],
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
    // One group, so the two font boxes always move to another line together.
    views.after(make('div', { className: 'planner-fonts' }, [...panel.querySelectorAll('.planner-heading > .planner-font-setting')]));
    const printing = window.BrightdeskPlannerPrint.create({
      make,
      printTable: frame.printTable,
      current: () => ui().current(),
      chosen: () => parts.chosen,
      headings: allHeadings,
      rows: taskRows,
      progress: PROGRESS,
      month: () => month || today().slice(0, 7)
    });
    frame.start({
      id: 'planner',
      layout: 'bar',
      productName: 'Brightdesk Planner',
      files: false,
      searchBox: 'planner-search',
      statusFrom: 'planner-status',
      create: [{ caption: 'New plan', drawing: 'pages', pick: newPlan }],
      templates: {
        items: window.BrightdeskPlannerTemplates.items,
        open: id => ui().add(dialogs.readyPlan(id)),
        own: window.brightdesk.templates && {
          list: () => window.brightdesk.templates.list(),
          import: () => window.brightdesk.templates.import(),
          open: async id => {
            const made = await window.brightdesk.templates.open(id);
            if (!made?.source) throw new Error('This template could not be opened.');
            ui().add(window.BrightdeskPlannerTemplates.build(made.source, { title: made.title || 'Imported template', start: today() }));
          },
          preview: id => window.brightdesk.templates.preview(id),
          remove: id => window.brightdesk.templates.remove(id),
          findOnline: () => window.brightdesk.templates.findOnline()
        },
        note: 'The picture shows what opens. The first day is today, and you can change everything.',
        shape: '16 / 9',
        width: 250,
        first: 4
      },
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
      scopes: printing.scopes,
      chooseScope: printing.choose,
      printed: printing.printed,
      tabs: () => window.BrightdeskProductWindow.tabs,
      currentTab: () => 'home',
      openTab: () => {},
      renderRibbon: () => renderToolbar()
    });
  }

  const TOOLS = {
    days: withPlan(() => parts.openCalendar(ui())),
    colours: withPlan(() => parts.openRules(ui())),
    baselines: withPlan(openBaselines),
    portfolio: withPlan(() => parts.editPortfolio(ui(), '', showPortfolio)),
    project: () =>
      parts.openProject(plan => {
        portfolio = '';
        ui().add(plan);
      }),
    change: () => parts.changeChosen(ui()),
    delete: () => parts.deleteChosen(ui())
  };
  const openTools = button =>
    frame.menu(button, 'Plan tools', [
      { caption: 'Working days and holidays…', pick: TOOLS.days },
      { caption: 'Colour rules…', pick: TOOLS.colours },
      { caption: 'Baselines…', pick: TOOLS.baselines },
      { caption: 'New portfolio…', pick: TOOLS.portfolio },
      { caption: 'Open a Microsoft Project file…', pick: TOOLS.project }
    ]);

  window.BrightdeskProductWindow = Object.freeze({
    start,
    arrange,
    showPortfolio,
    tool: id => TOOLS[id](),
    tabs: [['home', 'Home']],
    renderRibbon(toolbar) {
      bar(toolbar, 'plus', 'Add task', () => openTask()).classList.add('is-main');
      bar(toolbar, 'bucket', 'Add bucket', () => void newBucket());
      bar(toolbar, 'board', 'New plan', newPlan);
      bar(toolbar, 'rename', 'Rename plan', () => $('planner-rename').click());
      bar(
        toolbar,
        'fields',
        'Fields',
        withPlan(() => dialogs.editFields(ui())),
        { hint: 'Fields of your own for the tasks in this plan' }
      );
      bar(toolbar, 'template', 'Save as template', withPlan(dialogs.keepTemplate), { hint: 'Use this plan again as a template' });
      bar(toolbar, 'goal', 'Plan tools', button => openTools(button), {
        hint: 'Working days, colour rules, baselines, portfolios and Project files'
      }).setAttribute('aria-haspopup', 'true');
      bar(toolbar, 'table', 'Export', saveCsv, {
        hint: 'Save this plan as a file that spreadsheets can open'
      });
      window.BrightdeskDictation.addTool(toolbar, undefined, 'small');
      frame.addAppearanceMenu(toolbar);
    }
  });
})();
