// The Sprints view: the backlog and every sprint beside each other, with what is done and how long is left.
window.BrightdeskPlannerSprints = (() => {
  'use strict';

  const TYPE = 'application/x-brightdesk-task';
  const work = window.BrightdeskPlannerWork;

  function stateOf(sprint, today) {
    if (today > sprint.end) return ['is-over', 'Over'];
    if (today < sprint.start) {
      const days = work.daysBetween(today, sprint.start);
      return ['is-later', days === 1 ? 'Begins tomorrow' : `Begins in ${days} days`];
    }
    const left = work.daysBetween(today, sprint.end) + 1;
    return ['is-now', left === 1 ? 'Last day' : `${left} days left`];
  }
  // The first number field, such as Points, is added up too.
  function countOf(plan, tasks) {
    const field = plan.fields?.find(item => item.type === 'number');
    const sum = list => list.reduce((total, task) => total + (task.fields?.[field?.id] || 0), 0);
    const done = tasks.filter(task => task.progress === 'completed');
    const words = [`${done.length} of ${tasks.length} done`];
    if (field && sum(tasks)) words.push(`${field.name} ${sum(done)} of ${sum(tasks)}`);
    return {
      part: tasks.length ? done.length / tasks.length : 0,
      text: words.join(' · ')
    };
  }

  function draw({ plan, tasks, today, frame, readDate, openTask, ui, editSprint }) {
    const { make, icon } = frame;
    const more = window.BrightdeskPlannerTaskMore;
    function card(task) {
      const isDone = task.progress === 'completed';
      const check = make(
        'button',
        {
          type: 'button',
          className: 'planner-check',
          title: isDone ? 'Mark as not started' : 'Mark as completed'
        },
        isDone ? [icon('check', 13)] : []
      );
      check.setAttribute('aria-label', `${check.title}: ${task.title}`);
      check.setAttribute('aria-pressed', String(isDone));
      check.addEventListener('click', () =>
        ui.updateTask(task.id, {
          progress: isDone ? 'not-started' : 'completed'
        })
      );
      const field = plan.fields?.find(item => item.type === 'number');
      const value = task.fields?.[field?.id];
      const foot = [
        ...more.marks(plan, task),
        ...(task.priority === 'high' ? [make('span', { className: 'bd-pill is-red', text: 'High' })] : []),
        ...(value === undefined
          ? []
          : [
              make('span', {
                className: 'planner-points',
                text: String(value),
                title: field.name
              })
            ]),
        ...(task.assignedTo ? [make('span', { text: task.assignedTo })] : [])
      ];
      const part = make(
        'article',
        {
          className: `planner-sprint-card${isDone ? ' is-done' : ''}`,
          tabIndex: 0,
          draggable: true
        },
        [
          check,
          make('div', {}, [make('b', { text: task.title }), make('div', { className: 'planner-labels' }, more.labels(plan, task)), make('small', {}, foot)])
        ]
      );
      part.dataset.taskId = task.id;
      part.addEventListener('dragstart', event => event.dataTransfer.setData(TYPE, task.id));
      part.addEventListener('click', event => event.target.closest('button') || openTask(task));
      part.addEventListener('keydown', event => event.key === 'Enter' && event.target === part && openTask(task));
      return part;
    }
    const press = (caption, drawing, action) => {
      const part = make('button', { type: 'button', className: 'planner-x', title: caption }, [icon(drawing, 15)]);
      part.setAttribute('aria-label', caption);
      part.addEventListener('click', action);
      return part;
    };
    function column(sprint) {
      const inside = tasks.filter(task => (task.sprintId || '') === (sprint?.id || ''));
      const all = plan.tasks.filter(task => (task.sprintId || '') === (sprint?.id || ''));
      const head = [make('b', { text: sprint?.name || 'Backlog' })];
      const lines = [];
      if (sprint) {
        const [state, words] = stateOf(sprint, today);
        const isLeft = all.some(task => task.progress !== 'completed');
        head.push(
          ...(isLeft && state !== 'is-later'
            ? [
                press(`Move what is not finished in ${sprint.name} to the next sprint`, 'arrow', () =>
                  ui.change((service, now) => service.carryOver(now, sprint.id))
                )
              ]
            : []),
          press(`Change ${sprint.name}`, 'rename', () => editSprint(sprint)),
          press(`Delete ${sprint.name}`, 'trash', () => {
            if (window.confirm(`Delete ${sprint.name}? Its tasks go back to the backlog.`)) ui.change((service, now) => service.deleteSprint(now, sprint.id));
          })
        );
        const { part, text } = countOf(plan, all);
        const bar = make('div', { className: 'planner-sprint-bar' }, [make('i')]);
        bar.firstChild.style.width = `${part * 100}%`;
        lines.push(
          make('p', {}, [`${readDate(sprint.start)} – ${readDate(sprint.end)}`, make('span', { className: `planner-when ${state}`, text: words })]),
          bar,
          make('p', { text })
        );
      } else
        lines.push(
          make('p', {
            text: `${all.length} ${all.length === 1 ? 'task' : 'tasks'} without a sprint`
          })
        );
      const add = make('button', { type: 'button', className: 'planner-add' }, [icon('plus', 15), 'Add task']);
      add.addEventListener('click', async () => {
        const title = await frame.ask(sprint ? `New task in ${sprint.name}` : 'New task in the backlog', '', { action: 'Add' });
        if (title?.trim()) ui.change((service, now) => service.addTask(now, { title, sprintId: sprint?.id }));
      });
      const part = make('section', { className: 'planner-sprint' }, [make('header', {}, head), ...lines, add, ...inside.map(card)]);
      part.addEventListener('dragover', event => {
        if (!event.dataTransfer.types.includes(TYPE)) return;
        event.preventDefault();
        part.classList.add('is-over');
      });
      part.addEventListener('dragleave', event => part.contains(event.relatedTarget) || part.classList.remove('is-over'));
      part.addEventListener('drop', event => {
        event.preventDefault();
        const id = event.dataTransfer.getData(TYPE);
        if (id) ui.updateTask(id, { sprintId: sprint?.id || '' });
      });
      return part;
    }
    const add = make('button', { type: 'button', className: 'planner-add-sprint' }, [
      icon('plus', 17),
      plan.sprints?.length ? 'Add sprint' : 'Add the first sprint'
    ]);
    add.addEventListener('click', () => editSprint());
    return make('div', { className: 'planner-sprints' }, [column(null), ...(plan.sprints || []).map(column), add]);
  }

  return Object.freeze({ draw });
})();
