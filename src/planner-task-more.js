// The parts of one task that belong to the whole plan: labels, repeats, milestones, waiting, sprints and own fields.
window.BrightdeskPlannerTaskMore = (() => {
  'use strict';

  const work = window.BrightdeskPlannerWork;
  const { make, icon } = window.BrightdeskFrame;

  const pill = (plan, id) =>
    make('span', {
      className: `planner-label is-${id}`,
      text: work.labelName(plan, id)
    });
  const labels = (plan, task) => (task.labels || []).map(id => pill(plan, id));
  const mark = (drawing, text, caption) => make('span', { className: 'planner-mark', title: caption }, [icon(drawing, 13), text]);
  // Small signs on a card: a milestone, a repeat, and what it waits for.
  function marks(plan, task) {
    const before = work.waitsFor(plan, task);
    return [
      ...window.BrightdeskPlannerParts.marks(plan, task),
      ...(task.milestone ? [mark('milestone', 'Milestone', 'Milestone')] : []),
      ...(task.repeat ? [mark('repeat', work.repeatText(task.repeat), 'Comes back when it is finished')] : []),
      ...(before.length && task.progress !== 'completed' ? [mark('wait', 'Waits', `Waits for ${before.map(other => other.title).join(', ')}`)] : [])
    ];
  }

  function box(type, caption, value, keep, more = {}) {
    const part = make('input', { type, ...more });
    if (type === 'checkbox') part.checked = value === true;
    else part.value = value ?? '';
    part.setAttribute('aria-label', caption);
    part.addEventListener('change', () => keep(type === 'checkbox' ? part.checked : part.value));
    return part;
  }
  function pick(caption, choices, value, keep) {
    const part = make(
      'select',
      {},
      choices.map(([id, text]) => make('option', { value: id, text }))
    );
    part.value = value;
    part.setAttribute('aria-label', caption);
    part.addEventListener('change', () => keep(part.value));
    return part;
  }
  const link = (caption, action) => {
    const part = make('button', {
      type: 'button',
      className: 'planner-link',
      text: caption
    });
    part.addEventListener('click', action);
    return part;
  };

  function draw({ plan, task, change, small, openLabels, openFields }) {
    const set = (patch, focus) => change((service, now) => service.updateTask(now, task.id, patch), focus);

    const chips = work.LABELS.map(([id]) => {
      const name = work.labelName(plan, id);
      const isOn = (task.labels || []).includes(id);
      const part = make('button', { type: 'button', className: `planner-dot is-${id}`, title: name }, isOn ? [icon('check', 14)] : []);
      part.setAttribute('aria-label', `Label ${name}`);
      part.setAttribute('aria-pressed', String(isOn));
      part.addEventListener('click', () =>
        set(
          {
            labels: isOn ? task.labels.filter(other => other !== id) : [...(task.labels || []), id]
          },
          `Label ${name}`
        )
      );
      return part;
    });

    const { repeat } = task;
    const every = {
      day: 'days',
      week: 'weeks',
      month: 'months',
      year: 'years'
    }[repeat?.unit];
    const repeats = [
      pick('Repeats', [['', 'Does not repeat'], ...work.REPEATS], repeat?.unit || '', unit => set({ repeat: unit ? { unit, every: 1 } : null }, 'Repeats')),
      ...(every
        ? [
            make('div', { className: 'planner-every' }, [
              'Every',
              box('number', `Repeats every how many ${every}`, repeat.every, value => set({ repeat: { ...repeat, every: value } }), { min: 1, max: 99 }),
              every
            ])
          ]
        : []),
      ...(repeat
        ? [
            make('small', {
              text: 'When it is completed, the next one is made by itself.'
            })
          ]
        : [])
    ];

    const waits = (task.waits || []).map(id => {
      const other = plan.tasks.find(item => item.id === id);
      return make('div', { className: 'planner-step' }, [
        make('span', {
          className: `planner-before${other.progress === 'completed' ? ' is-done' : ''}`,
          text: other.title,
          title: other.title
        }),
        small(`Do not wait for ${other.title}`, 'close', () => set({ waits: task.waits.filter(item => item !== id) }, 'Wait for a task'))
      ]);
    });
    // Only tasks that do not already wait for this one.
    const free = plan.tasks.filter(other => !task.waits?.includes(other.id) && !work.leadsTo(plan, task.id, other.id));
    if (free.length)
      waits.push(
        pick(
          'Wait for a task',
          [['', 'Choose a task that comes first'], ...free.map(other => [other.id, other.title])],
          '',
          id => id && set({ waits: [...(task.waits || []), id] }, 'Wait for a task')
        )
      );

    const milestone = make('label', { className: 'planner-tick' }, [
      box('checkbox', 'Milestone', task.milestone, is => set({ milestone: is }, 'Milestone')),
      icon('milestone', 15),
      'Milestone'
    ]);

    const sprints = plan.sprints?.length
      ? [
          make('h3', { text: 'Sprint' }),
          pick('Sprint', [['', 'Backlog'], ...plan.sprints.map(sprint => [sprint.id, sprint.name])], task.sprintId || '', id => set({ sprintId: id }, 'Sprint'))
        ]
      : [];

    const own = (plan.fields || []).map(field => {
      const value = task.fields?.[field.id];
      const keep = next => set({ fields: { ...task.fields, [field.id]: next } }, field.name);
      if (field.type === 'yes') return make('label', { className: 'planner-tick' }, [box('checkbox', field.name, value, keep), field.name]);
      const control =
        field.type === 'choice'
          ? pick(field.name, [['', '–'], ...field.options.map(option => [option, option])], value || '', keep)
          : box(field.type, field.name, value, keep, field.type === 'number' ? { step: 'any' } : { maxLength: 500 });
      return make('label', { className: 'planner-date' }, [field.name, control]);
    });

    return [
      make('h3', { text: 'Labels' }),
      make('div', { className: 'planner-dots' }, chips),
      ...(task.labels?.length ? [make('div', { className: 'planner-labels' }, labels(plan, task))] : []),
      link('Name the labels…', openLabels),
      milestone,
      make('h3', { text: 'Repeats' }),
      ...repeats,
      make('h3', { text: 'Waits for' }),
      ...(waits.length ? waits : [make('small', { text: 'There is no other task to wait for yet.' })]),
      ...sprints,
      ...(own.length ? [make('h3', { text: 'Fields' }), ...own] : []),
      link('Fields of this plan…', openFields)
    ];
  }

  return Object.freeze({ labels, marks, draw });
})();
