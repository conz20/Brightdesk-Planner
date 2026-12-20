// Subtasks, history and goals of a task, choosing several tasks, the views by person and by goal, burndown, baselines,
// working days, colour rules, portfolios, and opening Microsoft Project files.
window.BrightdeskPlannerParts = (() => {
  'use strict';

  const work = window.BrightdeskPlannerWork;
  const insight = window.BrightdeskPlannerInsight;
  const { make, icon, dialog, menu, ask, showMessage } = window.BrightdeskFrame;
  const TYPE = 'application/x-brightdesk-task';
  const today = () => new Date().toLocaleDateString('en-CA');
  const many = (count, word) => `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;
  const readDate = value =>
    value
      ? new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        })
      : '–';
  const hoursText = hours => `${Math.round(hours * 10) / 10} h`;

  /* ---------- small pieces ---------- */
  function button(caption, drawing, action, className = '') {
    const part = make('button', { type: 'button', className }, [...(drawing ? [icon(drawing, 15)] : []), caption]);
    part.addEventListener('click', () => action(part));
    return part;
  }
  function cross(caption, action, drawing = 'close') {
    const part = make('button', { type: 'button', className: 'planner-x', title: caption }, [icon(drawing, 14)]);
    part.setAttribute('aria-label', caption);
    part.addEventListener('click', action);
    return part;
  }
  function select(label, choices, value = '', change = () => {}) {
    const part = make(
      'select',
      {},
      choices.map(([id, text]) => make('option', { value: id, text }))
    );
    part.setAttribute('aria-label', label);
    part.value = value;
    part.addEventListener('change', () => change(part.value));
    return part;
  }
  function input(label, type, value, change = () => {}, more = {}) {
    const part = make('input', { type, ...more });
    if (type === 'checkbox') part.checked = value === true;
    else part.value = value ?? '';
    part.setAttribute('aria-label', label);
    part.addEventListener('change', () => change(type === 'checkbox' ? part.checked : part.value));
    return part;
  }
  const tickRow = (caption, isOn, change) => make('label', { className: 'planner-tick' }, [input(caption, 'checkbox', isOn, change), caption]);
  const progressBar = part => {
    const bar = make('div', { className: 'planner-sprint-bar' }, [make('i')]);
    bar.firstChild.style.width = `${part * 100}%`;
    return bar;
  };
  // Tries a change on the open plan. Gives the reason when it cannot be done.
  function attempt(ui, action) {
    try {
      action(window.BrightdeskPlannerService, ui.current());
    } catch (error) {
      return error.message;
    }
    ui.change(action);
    return undefined;
  }
  const tell = problem => problem && showMessage(problem);

  /* ---------- one task: subtasks, effort, goals, history ---------- */
  function structure({ plan, task, change, openTask }) {
    const set = (patch, focus) => change((service, now) => service.updateTask(now, task.id, patch, { today: today() }), focus);
    const inside = work.childrenOf(plan, task.id);
    const rows = inside.map(other => {
      const open = button(other.title, '', () => openTask(other), 'planner-subtask');
      return make(
        'div',
        {
          className: `planner-step${other.progress === 'completed' ? ' is-done' : ''}`
        },
        [
          input(`Done: ${other.title}`, 'checkbox', other.progress === 'completed', is =>
            change((service, now) => service.updateTask(now, other.id, { progress: is ? 'completed' : 'not-started' }, { today: today() }))
          ),
          open,
          cross(`Take ${other.title} out of this task`, () => change((service, now) => service.updateTask(now, other.id, { parent: '' })))
        ]
      );
    });
    const add = input('New subtask', 'text', '', () => {}, {
      maxLength: 160,
      placeholder: 'Add a subtask'
    });
    const keep = focus =>
      add.value.trim() &&
      change(
        (service, now) =>
          service.addTask(now, {
            title: add.value,
            parent: task.id,
            bucketId: task.bucketId
          }),
        focus
      );
    add.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      keep('New subtask');
    });
    add.addEventListener('change', () => add.isConnected && keep());
    const notInside = new Set([task.id, ...work.insideOf(plan, task.id).map(other => other.id)]);
    const free = plan.tasks.filter(other => !notInside.has(other.id));
    const goals = (plan.goals || []).map(goal =>
      tickRow(goal.name, task.goals?.includes(goal.id) === true, is =>
        set(
          {
            goals: is ? [...(task.goals || []), goal.id] : task.goals.filter(id => id !== goal.id)
          },
          goal.name
        )
      )
    );
    const effort = inside.some(other => other.effort)
      ? [
          make('p', {
            className: 'planner-note',
            text: `${hoursText(task.effort || 0)} of work in the subtasks`
          })
        ]
      : [
          make('label', { className: 'planner-date' }, [
            'Effort in hours',
            input('Effort in hours', 'number', task.effort, value => set({ effort: value }), { min: 0, step: 'any' })
          ])
        ];
    return [
      make('h3', {
        text: inside.length ? `Subtasks ${inside.filter(other => other.progress === 'completed').length} of ${inside.length}` : 'Subtasks'
      }),
      ...(inside.length
        ? [
            make('small', {
              text: 'Dates and progress of this task come from its subtasks.'
            })
          ]
        : []),
      ...rows,
      add,
      ...(free.length
        ? [
            make('label', { className: 'planner-date' }, [
              'Part of',
              select(
                'Part of',
                [['', 'No other task'], ...work.outline(plan, free).map(({ task: other, depth }) => [other.id, '\u2003'.repeat(depth) + other.title])],
                task.parent || '',
                id => set({ parent: id }, 'Part of')
              )
            ])
          ]
        : []),
      ...effort,
      ...(goals.length ? [make('h3', { text: 'Goals' }), ...goals] : [])
    ];
  }

  const NAMES = {
    title: 'Name',
    description: 'Notes',
    bucketId: 'Bucket',
    priority: 'Priority',
    progress: 'Progress',
    startDate: 'Start',
    dueDate: 'Due',
    assignedTo: 'Assigned to',
    labels: 'Labels',
    milestone: 'Milestone',
    repeat: 'Repeats',
    fields: 'Fields',
    waits: 'Waits for',
    sprintId: 'Sprint',
    effort: 'Effort',
    parent: 'Part of',
    goals: 'Goals'
  };
  function sayValue(plan, key, value) {
    if (value === null || value === undefined || value === '' || value === false || (Array.isArray(value) && !value.length)) return 'empty';
    const titleOf = id => plan.tasks.find(task => task.id === id)?.title || 'a deleted task';
    const nameIn = (list, id) => list?.find(item => item.id === id)?.name || 'something deleted';
    switch (key) {
      case 'bucketId':
        return nameIn(plan.buckets, value);
      case 'sprintId':
        return nameIn(plan.sprints, value);
      case 'goals':
        return value.map(id => nameIn(plan.goals, id)).join(', ');
      case 'labels':
        return value.map(id => work.labelName(plan, id)).join(', ');
      case 'waits':
        return value.map(titleOf).join(', ');
      case 'parent':
        return titleOf(value);
      case 'startDate':
      case 'dueDate':
        return readDate(value);
      case 'repeat':
        return work.repeatText(value);
      case 'fields':
        return Object.entries(value)
          .map(([id, text]) => `${nameIn(plan.fields, id)} ${text === true ? 'Yes' : text}`)
          .join(', ');
      case 'effort':
        return hoursText(value);
      case 'milestone':
        return 'Yes';
      default:
        return String(value).replace('-', ' ');
    }
  }
  function history({ plan, task, change }) {
    const entries = task.history || [];
    const when = at =>
      new Date(at).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
    const after = (index, key) => {
      const later = entries.slice(index + 1).find(entry => Object.hasOwn(entry.was, key));
      return later ? later.was[key] : task[key];
    };
    const rows = entries
      .map((entry, index) =>
        make('div', { className: 'planner-comment' }, [
          make('small', { text: when(entry.at) }),
          ...Object.keys(entry.was).map(key =>
            make('p', {
              text: `${NAMES[key]}: ${sayValue(plan, key, entry.was[key])} → ${sayValue(plan, key, after(index, key))}`
            })
          ),
          button('Go back to before this', 'undo', () => change((service, now) => service.restoreVersion(now, task.id, index, { today: today() })), 'secondary')
        ])
      )
      .reverse();
    return [
      make('details', { className: 'planner-history' }, [
        make('summary', {
          text: `History${rows.length ? ` (${rows.length})` : ''}`
        }),
        make('small', {
          text: `Added ${when(task.createdAt)}. The last 30 changes are kept.`
        }),
        ...rows
      ])
    ];
  }
  // Signs on a card for what a task is part of.
  function marks(plan, task) {
    const mark = (drawing, text, caption) => make('span', { className: 'planner-mark', title: caption }, [icon(drawing, 13), text]);
    const inside = work.childrenOf(plan, task.id);
    const parent = plan.tasks.find(other => other.id === task.parent);
    return [
      ...(inside.length ? [mark('sprint', `${inside.filter(other => other.progress === 'completed').length}/${inside.length}`, 'Subtasks')] : []),
      ...(parent
        ? [
            make('span', {
              className: 'planner-part-of',
              text: `In ${parent.title}`,
              title: `Part of ${parent.title}`
            })
          ]
        : []),
      ...(task.effort ? [make('span', { className: 'planner-effort', text: hoursText(task.effort), title: 'Effort' })] : [])
    ];
  }

  /* ---------- several tasks at once ---------- */
  const chosen = new Set();
  let chosenIn = '';
  function follow(plan, shown) {
    if (chosenIn !== plan.id) chosen.clear();
    chosenIn = plan.id;
    for (const id of chosen) if (!shown.has(id)) chosen.delete(id);
  }
  function toggle(id) {
    if (!chosen.delete(id)) chosen.add(id);
  }
  function chosenBar(ui) {
    if (!chosen.size) return null;
    const count = make('b', { text: `${many(chosen.size, 'task')} chosen` });
    count.setAttribute('role', 'status');
    const bar = make('div', { className: 'planner-chosen' }, [
      count,
      button('Change…', 'rename', () => changeChosen(ui)),
      button('Delete', 'trash', () => deleteChosen(ui)),
      button('Choose none', 'close', () => {
        chosen.clear();
        ui.render();
      })
    ]);
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Chosen tasks');
    return bar;
  }
  function deleteChosen(ui) {
    if (!chosen.size) {
      showMessage('Choose some tasks in Grid first');
      return;
    }
    if (!window.confirm(`Delete ${many(chosen.size, 'task')}? Subtasks that are not chosen are kept.`)) return;
    tell(attempt(ui, (service, plan) => service.deleteTasks(plan, [...chosen])));
  }
  function changeChosen(ui) {
    const plan = ui.current();
    if (!plan || !chosen.size) {
      showMessage('Choose some tasks in Grid first');
      return;
    }
    const LEAVE = ['=', 'Leave as it is'];
    const labels = work.LABELS.map(([id]) => [id, work.labelName(plan, id)]);
    const parts = {
      bucketId: select('Bucket', [LEAVE, ...plan.buckets.map(bucket => [bucket.id, bucket.name])], '='),
      progress: select('Progress', [LEAVE, ['not-started', 'Not started'], ['in-progress', 'In progress'], ['completed', 'Completed']], '='),
      priority: select('Priority', [LEAVE, ['high', 'High'], ['normal', 'Normal'], ['low', 'Low']], '='),
      sprintId: plan.sprints?.length ? select('Sprint', [LEAVE, ['', 'Backlog'], ...plan.sprints.map(sprint => [sprint.id, sprint.name])], '=') : null,
      addLabel: select('Add a label', [['=', 'None'], ...labels], '='),
      removeLabel: select('Take away a label', [['=', 'None'], ...labels], '=')
    };
    const person = input('Assigned to', 'text', '', undefined, {
      placeholder: 'Leave as it is'
    });
    const nobody = input('Nobody', 'checkbox', false, is => (person.disabled = is));
    const due = input('Due date', 'date', '');
    const shift = input('Move the dates by', 'number', '', undefined, {
      placeholder: '0',
      step: 1
    });
    const row = (caption, part) => make('label', { className: 'planner-change-row' }, [make('span', { text: caption }), part]);
    dialog({
      title: `Change ${many(chosen.size, 'task')}`,
      content: [
        make('div', { className: 'planner-change' }, [
          row('Bucket', parts.bucketId),
          row('Progress', parts.progress),
          row('Priority', parts.priority),
          ...(parts.sprintId ? [row('Sprint', parts.sprintId)] : []),
          row('Assigned to', person),
          row('Assigned to nobody', nobody),
          row('Due date', due),
          row('Or move the dates by days', shift),
          row('Add a label', parts.addLabel),
          row('Take away a label', parts.removeLabel)
        ])
      ],
      action: 'Change',
      onAction: () => {
        const patch = Object.fromEntries(
          Object.entries(parts)
            .filter(([, part]) => part && part.value !== '=')
            .map(([key, part]) => [key, part.value])
        );
        if (nobody.checked) patch.assignedTo = '';
        else if (person.value.trim()) patch.assignedTo = person.value;
        if (due.value) patch.dueDate = due.value;
        if (shift.value.trim()) {
          const days = Number(shift.value);
          if (!Number.isInteger(days) || Math.abs(days) > 3650) return 'Write a whole number of days, such as 7 or -2.';
          if (due.value) return 'Choose a due date or a number of days, not both.';
          if (days) patch.shift = days;
        }
        if (!Object.keys(patch).length) return 'Choose what to change.';
        const count = chosen.size;
        const problem = attempt(ui, (service, now) => service.updateTasks(now, [...chosen], patch, { today: today() }));
        if (!problem) showMessage(`${many(count, 'task')} changed`);
        return problem;
      }
    }).classList.add('planner-change-dialog');
  }

  /* ---------- the view by person ---------- */
  let isWorkload = false;
  let weekFrom = '';
  function workloadTable({ plans, weeks, openPlan, setHours }) {
    const { weeks: mondays, people } = insight.workload(plans, weeks, 6);
    if (!people.length)
      return make('p', {
        className: 'planner-note',
        text: 'Nobody has a task yet. Assign tasks to people to see their work here.'
      });
    const head = make('tr', {}, [
      make('th', { text: 'Person' }),
      ...mondays.map(monday =>
        make('th', {
          text: new Date(`${monday}T12:00:00`).toLocaleDateString(undefined, {
            day: 'numeric',
            month: 'short'
          })
        })
      ),
      make('th', { text: 'Without a date' })
    ]);
    const rows = people.map(person => {
      const hours = setHours
        ? input(`Hours a day of ${person.name}`, 'number', insight.hoursOf(plans[0], person.name), value => setHours(person.name, value), {
            min: 0,
            max: 24,
            step: 'any'
          })
        : null;
      const cells = person.weeks.map(week => {
        const isOver = week.hours > week.room;
        const bar = make('i');
        bar.style.width = `${Math.min(100, week.room ? (week.hours / week.room) * 100 : week.hours ? 100 : 0)}%`;
        const cell = make(
          'td',
          {
            className: `planner-load${isOver ? ' is-over' : ''}`,
            title: week.tasks.join('\n')
          },
          [
            make('div', {}, [bar]),
            make('span', {
              text: `${Math.round(week.hours * 10) / 10} of ${Math.round(week.room * 10) / 10} h`
            }),
            ...(isOver ? [make('b', { text: 'Too much' })] : [])
          ]
        );
        return cell;
      });
      return make('tr', {}, [
        make('th', {}, [
          make('span', { text: person.name }),
          ...(hours ? [make('label', { className: 'planner-hours' }, [hours, 'h a day'])] : []),
          ...(person.withoutEffort
            ? [
                make('small', {
                  text: `${many(person.withoutEffort, 'task')} without effort`
                })
              ]
            : [])
        ]),
        ...cells,
        make('td', { text: person.undated ? hoursText(person.undated) : '–' })
      ]);
    });
    void openPlan;
    return make('div', { className: 'planner-grid-wrap' }, [
      make('table', { className: 'planner-grid planner-loads' }, [make('thead', {}, [head]), make('tbody', {}, rows)])
    ]);
  }
  function weekButtons(render) {
    weekFrom ||= insight.mondayOf(today());
    const move = by => () => {
      weekFrom = by ? work.shiftDay(weekFrom, by * 7) : insight.mondayOf(today());
      render();
    };
    return [button('Weeks before', 'left', move(-3)), button('This week', '', move(0)), button('Later weeks', 'right', move(3))];
  }
  function drawPeople({ plan, tasks, ui, openTask, readDay }) {
    const toggleView = (caption, is) => {
      const part = button(caption, '', () => {
        isWorkload = is;
        ui.render();
      });
      part.setAttribute('aria-pressed', String(isWorkload === is));
      return part;
    };
    const top = make('div', { className: 'planner-month-bar' }, [
      make('span', { className: 'planner-scales' }, [toggleView('Tasks', false), toggleView('Workload', true)]),
      ...(isWorkload ? weekButtons(ui.render) : [])
    ]);
    if (isWorkload)
      return make('div', { className: 'planner-people' }, [
        top,
        workloadTable({
          plans: [plan],
          weeks: weekFrom,
          setHours: (name, hours) => {
            const problem = attempt(ui, (_, now) => insight.setCapacity(now, name, hours));
            if (problem) {
              showMessage(problem);
              ui.render();
            }
          }
        }),
        make('p', {
          className: 'planner-note',
          text: 'The effort of each open task is spread over its working days. People who share a task share its hours.'
        })
      ]);
    const columns = ['', ...insight.peopleIn([plan])].map(name => {
      const own = tasks.filter(task => (name ? insight.peopleOf(task).includes(name) : !insight.peopleOf(task).length));
      const open = own.filter(task => task.progress !== 'completed');
      const hours = insight
        .single(plan)
        .filter(task => open.includes(task))
        .reduce((sum, task) => sum + (task.effort || 0), 0);
      const cards = own.map(task => {
        const isDone = task.progress === 'completed';
        const check = cross(`${isDone ? 'Mark as not started' : 'Mark as completed'}: ${task.title}`, () =>
          ui.updateTask(task.id, {
            progress: isDone ? 'not-started' : 'completed'
          })
        );
        check.className = 'planner-check';
        check.replaceChildren(...(isDone ? [icon('check', 13)] : []));
        check.setAttribute('aria-pressed', String(isDone));
        const colour = insight.colourOf(plan, task, today());
        const card = make(
          'article',
          {
            className: `planner-sprint-card${isDone ? ' is-done' : ''}${colour ? ` is-tinted is-${colour}` : ''}`,
            tabIndex: 0,
            draggable: true
          },
          [
            check,
            make('div', {}, [
              make('b', { text: task.title }),
              make('small', {}, [
                ...(task.dueDate
                  ? [
                      make('span', {
                        className: !isDone && task.dueDate < today() ? 'is-late' : '',
                        text: readDay(task.dueDate)
                      })
                    ]
                  : []),
                ...marks(plan, task)
              ])
            ])
          ]
        );
        card.dataset.taskId = task.id;
        card.addEventListener('dragstart', event => {
          event.dataTransfer.setData(TYPE, task.id);
          event.dataTransfer.setData('text/plain', name);
        });
        card.addEventListener('click', event => event.target.closest('button') || openTask(task));
        card.addEventListener('keydown', event => event.key === 'Enter' && event.target === card && openTask(task));
        return card;
      });
      const add = button(
        'Add task',
        'plus',
        async () => {
          const title = await ask(name ? `New task for ${name}` : 'New task for nobody yet', '', { action: 'Add' });
          if (title?.trim()) tell(attempt(ui, (service, now) => service.addTask(now, { title, assignedTo: name })));
        },
        'planner-add'
      );
      const column = make('section', { className: 'planner-sprint' }, [
        make('header', {}, [make('b', { text: name || 'Nobody yet' })]),
        make('p', {
          text: `${many(open.length, 'open task')}${hours ? ` · ${hoursText(hours)}` : ''}`
        }),
        add,
        ...cards
      ]);
      column.addEventListener('dragover', event => {
        if (!event.dataTransfer.types.includes(TYPE)) return;
        event.preventDefault();
        column.classList.add('is-over');
      });
      column.addEventListener('dragleave', event => column.contains(event.relatedTarget) || column.classList.remove('is-over'));
      column.addEventListener('drop', event => {
        event.preventDefault();
        const task = plan.tasks.find(item => item.id === event.dataTransfer.getData(TYPE));
        const from = event.dataTransfer.getData('text/plain');
        // Whoever shares the task keeps it.
        if (task)
          ui.updateTask(task.id, {
            assignedTo: name ? [...new Set([...insight.peopleOf(task).filter(other => other !== from), name])].join(', ') : ''
          });
      });
      return column;
    });
    return make('div', { className: 'planner-people' }, [top, make('div', { className: 'planner-sprints' }, columns)]);
  }

  /* ---------- the view by goal ---------- */
  function editGoal(ui, goal) {
    const name = input('Name of the goal', 'text', goal?.name, undefined, {
      maxLength: 100
    });
    const due = input('Reached by', 'date', goal?.due);
    const note = make('textarea', { rows: 3, value: goal?.note || '' });
    note.setAttribute('aria-label', 'Notes');
    dialog({
      title: goal ? 'Change goal' : 'New goal',
      content: [
        make('div', { className: 'planner-new-top' }, [make('label', {}, ['Name', name]), make('label', {}, ['Reached by', due])]),
        make('label', {}, ['Notes', note])
      ],
      action: goal ? 'Save' : 'Add',
      onAction: () => {
        const patch = { name: name.value, due: due.value, note: note.value };
        return attempt(ui, (_, plan) => (goal ? insight.updateGoal(plan, goal.id, patch) : insight.addGoal(plan, patch)));
      }
    });
    name.focus();
  }
  function drawGoals({ plan, ui, openTask }) {
    const cards = (plan.goals || []).map(goal => {
      const { done, all, late, part } = insight.goalCount(plan, goal.id, today());
      const tasks = plan.tasks.filter(task => task.goals?.includes(goal.id));
      const free = plan.tasks.filter(task => !task.goals?.includes(goal.id));
      const set = (task, goals) => ui.change((service, now) => service.updateTask(now, task.id, { goals }));
      const state = select('State of the goal', insight.GOAL_STATES, goal.state, value =>
        ui.change((_, now) => insight.updateGoal(now, goal.id, { state: value }))
      );
      state.className = `planner-goal-state is-${goal.state || 'none'}`;
      return make('section', { className: 'planner-chart planner-goal' }, [
        make('header', {}, [
          icon('goal', 20),
          make('h3', { text: goal.name }),
          state,
          cross(`Change ${goal.name}`, () => editGoal(ui, goal), 'rename'),
          cross(
            `Delete ${goal.name}`,
            () => window.confirm(`Delete the goal ${goal.name}? Its tasks stay.`) && ui.change((_, now) => insight.deleteGoal(now, goal.id)),
            'trash'
          )
        ]),
        ...(goal.note ? [make('p', { text: goal.note })] : []),
        progressBar(part),
        make('p', {
          className: 'planner-note',
          text: [`${done} of ${all} done`, late ? `${late} late` : '', goal.due ? `by ${readDate(goal.due)}` : ''].filter(Boolean).join(' · ')
        }),
        ...tasks.map(task =>
          make(
            'div',
            {
              className: `planner-step${task.progress === 'completed' ? ' is-done' : ''}`
            },
            [
              button(task.title, task.progress === 'completed' ? 'check' : '', () => openTask(task), 'planner-subtask'),
              cross(`Take ${task.title} out of this goal`, () =>
                set(
                  task,
                  task.goals.filter(id => id !== goal.id)
                )
              )
            ]
          )
        ),
        ...(free.length
          ? [
              select('Add a task to this goal', [['', 'Add a task to this goal'], ...free.map(task => [task.id, task.title])], '', id => {
                const task = plan.tasks.find(item => item.id === id);
                if (task) set(task, [...(task.goals || []), goal.id]);
              })
            ]
          : [])
      ]);
    });
    const add = button(cards.length ? 'Add goal' : 'Add the first goal', 'plus', () => editGoal(ui), 'planner-add-sprint');
    return make('div', { className: 'planner-charts planner-goals' }, [...cards, add]);
  }

  /* ---------- burndown ---------- */
  const burn = { sprintId: '', unit: 'tasks' };
  const SPACE = 'http://www.w3.org/2000/svg';
  function draw(tag, values, text) {
    const part = document.createElementNS(SPACE, tag);
    Object.entries(values).forEach(([name, value]) => part.setAttribute(name, value));
    if (text !== undefined) part.textContent = text;
    return part;
  }
  function drawBurndown({ plan, ui }) {
    if (!plan.sprints?.some(sprint => sprint.id === burn.sprintId)) burn.sprintId = '';
    const { days } = insight.burndown(plan, { today: today(), ...burn });
    const choose = key => value => {
      burn[key] = value;
      ui.render();
    };
    const head = make('header', {}, [
      make('h3', { text: 'Burndown' }),
      ...(plan.sprints?.length
        ? [select('Burndown of', [['', 'Whole plan'], ...plan.sprints.map(sprint => [sprint.id, sprint.name])], burn.sprintId, choose('sprintId'))]
        : []),
      select(
        'Counted in',
        [
          ['tasks', 'Tasks'],
          ['hours', 'Hours of effort']
        ],
        burn.unit,
        choose('unit')
      )
    ]);
    const card = body => make('section', { className: 'planner-chart planner-burn' }, [head, ...body]);
    const most = Math.max(...days.map(day => Math.max(day.left ?? 0, day.ideal)), 0);
    if (days.length < 2 || !most)
      return card([
        make('p', {
          className: 'planner-note',
          text: burn.unit === 'hours' ? 'Give tasks an effort in hours to see this chart.' : 'Add tasks with dates to see this chart.'
        })
      ]);
    const [width, height, left, right, top, bottom] = [860, 260, 44, 14, 12, 30];
    const x = index => left + (index / (days.length - 1)) * (width - left - right);
    const y = value => height - bottom - (value / most) * (height - top - bottom);
    const picture = draw('svg', {
      viewBox: `0 0 ${width} ${height}`,
      role: 'img',
      'aria-label': `${days.findLast(day => day.left !== null)?.left ?? 0} left of ${most}`
    });
    const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2500, 5000, 10000].find(size => most / size <= 5) || Math.ceil(most / 5);
    for (let value = 0; value <= most; value += step)
      picture.append(
        draw('line', {
          x1: left,
          x2: width - right,
          y1: y(value),
          y2: y(value),
          class: 'is-grid'
        }),
        draw('text', { x: left - 8, y: y(value) + 4, 'text-anchor': 'end' }, value)
      );
    const every = Math.ceil(days.length / 8);
    const short = date =>
      new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short'
      });
    days.forEach(
      (day, index) =>
        index % every === 0 &&
        picture.append(
          draw(
            'text',
            {
              x: x(index),
              y: height - 8,
              'text-anchor': index ? 'middle' : 'start'
            },
            short(day.date)
          )
        )
    );
    const line = (points, className) =>
      picture.append(
        draw('path', {
          d: points.map(([px, py], index) => `${index ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(''),
          class: className
        })
      );
    line(
      days.map((day, index) => [x(index), y(day.ideal)]),
      'is-ideal'
    );
    const real = days.map((day, index) => [x(index), day.left === null ? null : y(day.left)]).filter(([, value]) => value !== null);
    line(real, 'is-real');
    if (real.length)
      picture.append(
        draw('circle', {
          cx: real.at(-1)[0],
          cy: real.at(-1)[1],
          r: 5,
          class: 'is-now'
        })
      );
    const unit = burn.unit === 'hours' ? 'hours' : 'tasks';
    days.forEach((day, index) => {
      const zone = draw('rect', {
        x: x(index - 0.5),
        y: top,
        width: (width - left - right) / (days.length - 1),
        height: height - top - bottom,
        class: 'is-zone'
      });
      zone.append(
        draw(
          'title',
          {},
          `${readDate(day.date)}\n${day.left === null ? '' : `Left: ${Math.round(day.left * 10) / 10} ${unit}\n`}Even pace: ${Math.round(day.ideal * 10) / 10}`
        )
      );
      picture.append(zone);
    });
    const key = make('ul', { className: 'planner-burn-key' }, [
      make('li', {}, [make('i', { className: 'is-real' }), `Left (${unit})`]),
      make('li', {}, [make('i', { className: 'is-ideal' }), 'Even pace'])
    ]);
    return card([picture, key]);
  }

  /* ---------- baselines ---------- */
  const KINDS = {
    new: 'New',
    gone: 'Deleted',
    same: 'As planned',
    changed: 'Begins another day'
  };
  function compareTable(plan, id) {
    const days = row =>
      row.kind === 'later' ? `${many(row.days, 'day')} later` : row.kind === 'earlier' ? `${many(-row.days, 'day')} earlier` : KINDS[row.kind];
    const span = part => (part?.end ? `${readDate(part.start)}${part.start === part.end ? '' : ` – ${readDate(part.end)}`}` : '–');
    return make('div', { className: 'planner-compare' }, [
      make('table', { className: 'planner-grid' }, [
        make('thead', {}, [
          make(
            'tr',
            {},
            ['Task', 'Baseline', 'Now', 'Difference'].map(text => make('th', { text }))
          )
        ]),
        make(
          'tbody',
          {},
          insight
            .compare(plan, id)
            .map(row =>
              make('tr', { className: `is-${row.kind}` }, [
                make('td', { text: row.title }),
                make('td', { text: span(row.was) }),
                make('td', { text: span(row.now) }),
                make('td', { text: days(row) })
              ])
            )
        )
      ])
    ]);
  }
  function openBaselines(ui, { shown, show }) {
    const list = make('div', { className: 'planner-field-rows' });
    const table = make('div');
    const name = input('Name of the baseline', 'text', '', undefined, {
      maxLength: 100,
      placeholder: 'Name, such as First plan'
    });
    let open = shown;
    function redraw() {
      const plan = ui.current();
      const baselines = plan.baselines || [];
      if (!baselines.some(item => item.id === open)) open = baselines[0]?.id || '';
      list.replaceChildren(
        ...(baselines.length
          ? baselines.map(baseline => {
              const pick = button(
                baseline.name,
                '',
                () => {
                  open = baseline.id;
                  redraw();
                },
                'planner-subtask'
              );
              pick.setAttribute('aria-pressed', String(open === baseline.id));
              return make('div', { className: 'planner-step' }, [
                pick,
                make('small', {
                  text: new Date(baseline.at).toLocaleDateString(undefined, {
                    dateStyle: 'medium'
                  })
                }),
                tickRow('On the timeline', shown === baseline.id, is => {
                  shown = is ? baseline.id : '';
                  show(shown);
                  redraw();
                }),
                cross(
                  `Delete ${baseline.name}`,
                  () => {
                    if (!window.confirm(`Delete the baseline ${baseline.name}? The plan stays as it is.`)) return;
                    ui.change((_, now) => insight.deleteBaseline(now, baseline.id));
                    redraw();
                  },
                  'trash'
                )
              ]);
            })
          : [
              make('p', {
                className: 'planner-note',
                text: 'A baseline keeps the dates of every task as they are now. Later you see what moved since.'
              })
            ])
      );
      table.replaceChildren(...(open ? [compareTable(plan, open)] : []));
    }
    const problem = make('p', { className: 'bd-problem' });
    problem.setAttribute('role', 'alert');
    const keep = button('Keep the plan as it is now', 'plus', () => {
      problem.textContent = attempt(ui, (_, plan) => insight.keepBaseline(plan, name.value.trim() || `Baseline ${(plan.baselines?.length || 0) + 1}`)) || '';
      if (problem.textContent) return;
      name.value = '';
      open = ui.current().baselines.at(-1).id;
      redraw();
    });
    redraw();
    dialog({
      title: 'Baselines',
      content: [make('div', { className: 'planner-baseline-new' }, [name, keep]), problem, list, table]
    }).classList.add('planner-wide-dialog');
  }

  /* ---------- working days and holidays ---------- */
  const WEEK = [
    [1, 'Monday'],
    [2, 'Tuesday'],
    [3, 'Wednesday'],
    [4, 'Thursday'],
    [5, 'Friday'],
    [6, 'Saturday'],
    [0, 'Sunday']
  ];
  function openCalendar(ui) {
    const now = ui.current().calendar || {
      days: [0, 1, 2, 3, 4, 5, 6],
      holidays: []
    };
    const days = WEEK.map(([id, name]) => [id, input(name, 'checkbox', now.days.includes(id)), name]);
    const rows = make('div', { className: 'planner-field-rows' });
    const holidays = [];
    function addRow(holiday = {}) {
      const name = input('Name of the holiday', 'text', holiday.name, undefined, { maxLength: 60, placeholder: 'Name, such as Christmas' });
      const start = input('First day', 'date', holiday.start, value => {
        if (!end.value || end.value < value) end.value = value;
      });
      const end = input('Last day', 'date', holiday.end);
      const yearly = input('Every year', 'checkbox', holiday.isYearly === true);
      const entry = { name, start, end, yearly };
      const part = make('div', { className: 'planner-holiday' }, [
        name,
        start,
        end,
        make('label', { className: 'planner-tick' }, [yearly, 'Every year']),
        cross(
          'Delete this holiday',
          () => {
            holidays.splice(holidays.indexOf(entry), 1);
            part.remove();
          },
          'trash'
        )
      ]);
      holidays.push(entry);
      rows.append(part);
      return name;
    }
    now.holidays.forEach(addRow);
    dialog({
      title: 'Working days and holidays',
      content: [
        make('p', {
          className: 'planner-note',
          text: 'Tasks that move by themselves skip the other days. Dates you choose yourself always stay.'
        }),
        make(
          'div',
          { className: 'planner-week' },
          days.map(([, box, name]) => make('label', {}, [box, name.slice(0, 3)]))
        ),
        make('h3', { text: 'Holidays' }),
        rows,
        button('Add a holiday', 'plus', () => addRow().focus(), 'planner-link')
      ],
      action: 'Save',
      onAction: () => {
        const filled = holidays.filter(({ name, start }) => name.value.trim() || start.value);
        const calendar = {
          days: days.filter(([, box]) => box.checked).map(([id]) => id),
          holidays: filled.map(({ name, start, end, yearly }) => ({
            name: name.value,
            start: start.value,
            end: end.value,
            isYearly: yearly.checked
          }))
        };
        return attempt(ui, (service, plan) => service.setCalendar(plan, calendar));
      }
    }).classList.add('planner-wide-dialog');
  }

  /* ---------- colour rules ---------- */
  function openRules(ui) {
    const plan = ui.current();
    const fields = insight.ruleFields(plan);
    let rules = (plan.colourRules || []).filter(rule => fields.some(([id]) => id === rule.field)).map(rule => ({ ...rule }));
    const list = make('div', { className: 'planner-field-rows' });
    function redraw() {
      list.replaceChildren(
        ...(rules.length
          ? rules.map((rule, index) => {
              const [, , tests, values] = fields.find(([id]) => id === rule.field);
              if (!Object.hasOwn(tests, rule.is)) rule.is = Object.keys(tests)[0];
              const which = select('What to look at', fields, rule.field, value => {
                Object.assign(rule, { field: value, is: '', value: '' });
                redraw();
              });
              const test = select('Test', Object.entries(tests), rule.is, value => {
                rule.is = value;
                redraw();
              });
              let value = make('span');
              if (insight.needsValue(rule.is)) {
                if (Array.isArray(values)) {
                  if (!values.some(([id]) => id === rule.value)) rule.value = values[0]?.[0] || '';
                  value = select('Value', values, rule.value, next => (rule.value = next));
                } else {
                  value = input('Value', values, rule.value);
                  value.addEventListener('input', () => (rule.value = value.value));
                }
              }
              const dot = make('button', {
                type: 'button',
                className: `planner-dot is-${rule.colour}`,
                title: 'Choose the colour'
              });
              dot.setAttribute('aria-label', `Colour: ${work.LABELS.find(([id]) => id === rule.colour)[1]}`);
              dot.addEventListener('click', () => {
                const at = work.LABELS.findIndex(([id]) => id === rule.colour);
                [rule.colour] = work.LABELS[(at + 1) % work.LABELS.length];
                redraw();
                list.children[index].querySelector('.planner-dot').focus();
              });
              const up = cross(
                'Move this rule up',
                () => {
                  rules.splice(index - 1, 0, ...rules.splice(index, 1));
                  redraw();
                },
                'up'
              );
              up.disabled = index === 0;
              return make('div', { className: 'planner-rule' }, [
                dot,
                which,
                test,
                value,
                up,
                cross(
                  'Delete this rule',
                  () => {
                    rules = rules.filter(other => other !== rule);
                    redraw();
                  },
                  'trash'
                )
              ]);
            })
          : [
              make('p', {
                className: 'planner-note',
                text: 'A rule gives tasks a colour by itself, such as red when they are late. The first rule that fits is used.'
              })
            ])
      );
    }
    redraw();
    dialog({
      title: 'Colour rules',
      content: [
        list,
        button(
          'Add a rule',
          'plus',
          () => {
            rules.push({
              field: 'due',
              is: 'late',
              value: '',
              colour: work.LABELS[(rules.length * 5 + 1) % work.LABELS.length][0]
            });
            redraw();
          },
          'planner-link'
        )
      ],
      action: 'Save',
      onAction: () => attempt(ui, (_, now) => insight.setRules(now, rules))
    }).classList.add('planner-wide-dialog');
  }

  /* ---------- portfolios ---------- */
  function editPortfolio(ui, name, show) {
    const plans = ui.plans();
    const box = input('Name of the portfolio', 'text', name, undefined, {
      maxLength: 100,
      placeholder: 'Name, such as Home projects'
    });
    const ticks = plans.map(plan => [
      plan.id,
      input(plan.title, 'checkbox', name ? plan.portfolios?.includes(name) === true : plan.id === ui.current()?.id),
      plan.title
    ]);
    dialog({
      title: name ? 'Change portfolio' : 'New portfolio',
      content: [
        make('label', {}, ['Name', box]),
        make('h3', { text: 'Plans in it' }),
        make(
          'div',
          { className: 'planner-portfolio-ticks' },
          ticks.map(([, tick, title]) => make('label', { className: 'planner-tick' }, [tick, title]))
        )
      ],
      action: name ? 'Save' : 'Create',
      onAction: () => {
        const ids = ticks.filter(([, tick]) => tick.checked).map(([id]) => id);
        if (!ids.length) return 'Choose at least one plan.';
        try {
          ui.replaceAll(insight.setPortfolio(plans, box.value, ids, name));
        } catch (error) {
          return error.message;
        }
        show(box.value.trim());
        return undefined;
      }
    });
    box.focus();
  }
  const STATES = {
    empty: ['', 'No tasks'],
    done: ['is-done', 'Finished'],
    late: ['is-late', 'Has late tasks'],
    'on-track': ['is-now', 'On track'],
    'not-started': ['', 'Not started']
  };
  let isPortfolioWork = false;
  function drawPortfolio({ name, ui, show }) {
    const plans = insight.inPortfolio(ui.plans(), name);
    const sums = plans.map(plan => [plan, insight.summary(plan, today())]);
    const dated = sums.filter(([, sum]) => sum.end);
    const from = dated.map(([, sum]) => sum.begin).sort()[0];
    const to = dated
      .map(([, sum]) => sum.end)
      .sort()
      .at(-1);
    const all = from ? Math.max(1, work.daysBetween(from, to) + 1) : 1;
    const at = date => (work.daysBetween(from, date) / all) * 100;
    const rows = sums.map(([plan, sum]) => {
      const lane = make('div', { className: 'planner-lane' });
      if (sum.end) {
        const bar = make('i', { title: `${readDate(sum.begin)} – ${readDate(sum.end)}` }, [make('b')]);
        bar.style.left = `${at(sum.begin)}%`;
        bar.style.width = `${Math.max(1, at(work.shiftDay(sum.end, 1)) - at(sum.begin))}%`;
        bar.firstChild.style.width = `${sum.part * 100}%`;
        const diamonds = plan.tasks
          .filter(task => task.milestone && task.dueDate)
          .map(task => {
            const mark = make('em', {
              title: `${task.title}: ${readDate(task.dueDate)}`
            });
            mark.style.left = `${at(task.dueDate)}%`;
            return mark;
          });
        lane.append(bar, ...diamonds);
        if (today() >= from && today() <= to) {
          const now = make('u', { title: 'Today' });
          now.style.left = `${at(today())}%`;
          lane.append(now);
        }
      }
      const [state, words] = STATES[sum.state];
      const open = button(plan.title, '', () => ui.open(plan.id), 'planner-link');
      return make('tr', {}, [
        make('td', {}, [open]),
        make('td', {}, [
          make('span', {
            className: `planner-when ${state}`,
            text: sum.state === 'late' ? many(sum.late, 'late task') : words
          })
        ]),
        make('td', {}, [progressBar(sum.part), make('small', { text: `${sum.done} of ${sum.all} done` })]),
        make('td', {
          text: sum.end ? `${readDate(sum.begin)} – ${readDate(sum.end)}` : '–'
        }),
        make('td', {
          text: sum.hours ? `${hoursText(sum.hoursLeft)} of ${hoursText(sum.hours)}` : '–'
        }),
        make('td', { className: 'is-lane' }, [lane])
      ]);
    });
    const total = sums.reduce(
      (sum, [, one]) => ({
        done: sum.done + one.done,
        all: sum.all + one.all,
        late: sum.late + one.late
      }),
      { done: 0, all: 0, late: 0 }
    );
    const table = make('div', { className: 'planner-grid-wrap' }, [
      make('table', { className: 'planner-grid planner-portfolio-table' }, [
        make('thead', {}, [
          make(
            'tr',
            {},
            ['Plan', 'State', 'Progress', 'Dates', 'Work left', from ? `${readDate(from)} to ${readDate(to)}` : 'Timeline'].map(text => make('th', { text }))
          )
        ]),
        make('tbody', {}, rows)
      ])
    ]);
    const choose = (caption, is) => {
      const part = button(caption, '', () => {
        isPortfolioWork = is;
        ui.render();
      });
      part.setAttribute('aria-pressed', String(isPortfolioWork === is));
      return part;
    };
    return make('div', { className: 'planner-portfolio' }, [
      make('header', { className: 'planner-heading' }, [
        make('div', {}, [
          make('h2', { text: name }),
          make('p', {
            text: `${many(plans.length, 'plan')} · ${total.done} of ${many(total.all, 'task')} done${total.late ? ` · ${total.late} late` : ''}`
          })
        ]),
        button('Change…', 'rename', () => editPortfolio(ui, name, show), 'planner-add-sprint'),
        button(
          'Delete',
          'trash',
          () => {
            if (!window.confirm(`Delete the portfolio ${name}? Its plans stay.`)) return;
            ui.replaceAll(insight.setPortfolio(ui.plans(), '', [], name));
            show('');
          },
          'planner-add-sprint'
        )
      ]),
      make('div', { className: 'planner-month-bar' }, [
        make('span', { className: 'planner-scales' }, [choose('Plans', false), choose('Workload', true)]),
        ...(isPortfolioWork ? weekButtons(ui.render) : [])
      ]),
      isPortfolioWork ? workloadTable({ plans, weeks: weekFrom }) : table
    ]);
  }

  /* ---------- opening a Microsoft Project file ---------- */
  function openProject(add) {
    const box = make('input', { type: 'file', accept: '.mpp,.mpt,.xml' });
    box.addEventListener('change', async () => {
      const [file] = box.files;
      if (!file) return;
      try {
        const reader = window.BrightdeskPlannerProjectFile;
        const { plan, leftOut } = reader.toPlan(reader.read(await file.arrayBuffer()), { name: file.name.replace(/\.[^.]+$/, '') });
        add(plan);
        showMessage(
          `${many(plan.tasks.length, 'task')} opened from ${file.name}${leftOut ? `. ${many(leftOut, 'link')} of a kind that plans do not have ${leftOut === 1 ? 'was' : 'were'} left out` : ''}`
        );
      } catch (error) {
        dialog({
          title: 'This file could not be opened',
          content: [make('p', { text: error.message })]
        });
      }
    });
    box.click();
  }

  return Object.freeze({
    structure,
    history,
    marks,
    chosen,
    follow,
    toggle,
    chosenBar,
    changeChosen,
    deleteChosen,
    drawPeople,
    drawGoals,
    editGoal,
    drawBurndown,
    openBaselines,
    openCalendar,
    openRules,
    editPortfolio,
    drawPortfolio,
    openProject,
    menu
  });
})();
