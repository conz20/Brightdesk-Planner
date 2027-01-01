// Charts and Schedule for a plan. The counting is kept apart from the drawing so it can be checked by itself.
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BrightdeskPlannerViews = api;
})(typeof window === 'undefined' ? globalThis : window, () => {
  'use strict';

  const monthTitle = typeof require === 'function' ? require('./month-title.js') : globalThis.BrightdeskMonthTitle;

  const STATES = [
    ['not-started', 'Not started'],
    ['in-progress', 'In progress'],
    ['late', 'Late'],
    ['completed', 'Completed']
  ];
  const PRIORITIES = [
    ['high', 'High'],
    ['normal', 'Normal'],
    ['low', 'Low']
  ];

  const STYLES = `
@media screen {
html.bd-planner .planner-tools[hidden] { display: none; }
html.bd-planner { --plan-not-started: #8a8f98; --plan-in-progress: #2f6fdb; --plan-late: #c4314b; --plan-completed: #2e7d32; }
html.bd-planner.bd-dark { --plan-not-started: #a3a8b1; --plan-in-progress: #7fb0ff; --plan-late: #ff8a96; --plan-completed: #7bc97f; }
html.bd-planner .planner-charts { display: grid; flex: 1; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); align-content: start; gap: 14px; min-height: 0; padding: 14px 2px 18px; overflow: auto; }
html.bd-planner .planner-chart { margin: 0; padding: 14px 18px 18px; background: var(--bd-field); border: 1px solid var(--bd-rule); border-radius: 7px; }
html.bd-planner .planner-chart h3 { margin: 0 0 12px; color: var(--bd-ink2); font-size: 14px; font-weight: 600; }
html.bd-planner .planner-ring { display: flex; flex-wrap: wrap; align-items: center; gap: 22px; }
html.bd-planner .planner-ring svg { width: 150px; height: 150px; }
html.bd-planner .planner-ring svg text { fill: var(--bd-ink2); font-size: 13px; text-anchor: middle; }
html.bd-planner .planner-ring svg .is-number { font-size: 34px; font-weight: 600; }
html.bd-planner .planner-key { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; font-size: 13px; }
html.bd-planner .planner-key li { display: flex; align-items: center; gap: 9px; }
html.bd-planner .planner-key i { width: 12px; height: 12px; border-radius: 3px; }
html.bd-planner .planner-key b { margin-left: auto; padding-left: 18px; font-weight: 600; }
html.bd-planner .planner-bars { display: grid; grid-template-columns: minmax(60px, max-content) 1fr 24px; align-items: center; gap: 10px 12px; font-size: 13px; }
html.bd-planner .planner-bars > span { max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
html.bd-planner .planner-bar { display: flex; gap: 2px; height: 20px; background: var(--bd-bar); border-radius: 3px; overflow: hidden; }
html.bd-planner .planner-bar i { min-width: 3px; }
html.bd-planner .planner-schedule { display: flex; flex: 1; gap: 14px; min-height: 0; padding-bottom: 14px; }
html.bd-planner .planner-month { display: flex; flex: 1; flex-direction: column; min-width: 0; }
html.bd-planner .planner-month-bar { display: flex; align-items: center; gap: 6px; margin: 0 0 8px; }
html.bd-planner .planner-month-bar h3 { margin: 0 0 0 8px; color: var(--bd-ink2); font-size: 16px; font-weight: 600; }
html.bd-planner .planner-month-bar button { min-width: 30px; height: 30px; padding: 0 10px; color: var(--bd-ink2); background: var(--bd-field); border: 1px solid var(--bd-rule); border-radius: 4px; font: inherit; font-size: 13px; cursor: pointer; }
html.bd-planner .planner-month-bar button:hover { background: var(--bd-hover); }
html.bd-planner .planner-month-names, html.bd-planner .planner-month-days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
html.bd-planner .planner-month-names span { padding: 5px 8px; color: var(--bd-quiet); font-size: 12.5px; }
html.bd-planner .planner-month-days { flex: 1; grid-auto-rows: minmax(86px, 1fr); min-height: 0; border: solid var(--bd-rule); border-width: 1px 0 0 1px; overflow: auto; }
html.bd-planner .planner-day { min-width: 0; padding: 4px 5px; background: var(--bd-field); border: solid var(--bd-rule); border-width: 0 1px 1px 0; overflow: auto; }
html.bd-planner .planner-day.is-outside { background: var(--bd-bar); }
html.bd-planner .planner-day.is-over { background: var(--bd-tint); }
html.bd-planner .planner-day time { display: inline-grid; place-items: center; min-width: 22px; height: 22px; color: var(--bd-quiet); font-size: 12.5px; }
html.bd-planner .planner-day.is-today time { color: #fff; background: var(--bd-fill); border-radius: 11px; font-weight: 600; }
html.bd-planner .planner-chip { display: block; width: 100%; margin: 2px 0 0; padding: 3px 7px; overflow: hidden; color: var(--bd-ink2); background: var(--bd-tint); border: 0; border-left: 3px solid var(--chip); border-radius: 3px; font: inherit; font-size: 12.5px; text-align: left; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
html.bd-planner .planner-chip.is-done { text-decoration: line-through; }
html.bd-planner .planner-undated { flex: 0 0 200px; margin: 0; padding: 10px 12px; background: var(--bd-bar); border: 1px solid var(--bd-rule); border-radius: 6px; overflow: auto; }
html.bd-planner .planner-undated h3 { margin: 0 0 8px; color: var(--bd-ink2); font-size: 13.5px; font-weight: 600; }
html.bd-planner .planner-undated p { margin: 0; font-size: 12.5px; }
@media (max-width: 900px) { html.bd-planner .planner-undated { display: none; } }
}`;

  const stateOf = (task, today) => (task.progress !== 'completed' && task.dueDate && task.dueDate < today ? 'late' : task.progress);

  function countProgress(tasks, today) {
    const counts = Object.fromEntries(STATES.map(([id]) => [id, 0]));
    tasks.forEach(task => {
      counts[stateOf(task, today)] += 1;
    });
    return counts;
  }

  function chartData(plan, today) {
    const row = (name, tasks) => ({
      name,
      total: tasks.length,
      counts: countProgress(tasks, today)
    });
    // People who share a task are counted one by one.
    const peopleOf = task => {
      const names = String(task.assignedTo || '')
        .split(/[,;]/)
        .map(name => name.trim())
        .filter(Boolean);
      return names.length ? names : [''];
    };
    const names = [...new Set(plan.tasks.flatMap(peopleOf))].sort((a, b) => (a === '') - (b === '') || a.localeCompare(b));
    const counts = countProgress(plan.tasks, today);
    return {
      counts,
      left: plan.tasks.length - counts.completed,
      buckets: plan.buckets.map(bucket =>
        row(
          bucket.name,
          plan.tasks.filter(task => task.bucketId === bucket.id)
        )
      ),
      priorities: PRIORITIES.map(([id, name]) =>
        row(
          name,
          plan.tasks.filter(task => task.priority === id)
        )
      ),
      people: names.map(name =>
        row(
          name || 'Unassigned',
          plan.tasks.filter(task => peopleOf(task).includes(name))
        )
      )
    };
  }

  function monthWeeks(year, month) {
    const first = new Date(Date.UTC(year, month, 1));
    const start = 1 - ((first.getUTCDay() + 6) % 7);
    const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const weeks = [];
    for (let day = start; day <= days; day += 7)
      weeks.push(
        Array.from({ length: 7 }, (_, index) => {
          const date = new Date(Date.UTC(year, month, day + index));
          return {
            date: date.toISOString().slice(0, 10),
            inMonth: date.getUTCMonth() === first.getUTCMonth()
          };
        })
      );
    return weeks;
  }

  function schedule(tasks) {
    const byDay = new Map();
    tasks.filter(task => task.dueDate).forEach(task => byDay.set(task.dueDate, [...(byDay.get(task.dueDate) || []), task]));
    return { byDay, unscheduled: tasks.filter(task => !task.dueDate) };
  }

  /* ---------- drawing ---------- */
  let styled = false;
  function addStyles() {
    if (styled) return;
    styled = true;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(STYLES);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }

  const colour = id => `var(--plan-${id})`;

  function ring(counts, left) {
    const space = 'http://www.w3.org/2000/svg';
    const draw = (tag, values, text) => {
      const part = document.createElementNS(space, tag);
      Object.entries(values).forEach(([name, value]) => part.setAttribute(name, value));
      if (text !== undefined) part.textContent = text;
      return part;
    };
    const picture = draw('svg', {
      viewBox: '0 0 150 150',
      role: 'img',
      'aria-label': `${left} tasks left`
    });
    const total = STATES.reduce((sum, [id]) => sum + counts[id], 0);
    const around = 2 * Math.PI * 60;
    const circle = values =>
      draw('circle', {
        cx: 75,
        cy: 75,
        r: 60,
        fill: 'none',
        'stroke-width': 20,
        transform: 'rotate(-90 75 75)',
        ...values
      });
    picture.append(circle({ style: 'stroke: var(--bd-bar)' }));
    let done = 0;
    STATES.filter(([id]) => counts[id]).forEach(([id]) => {
      const part = (counts[id] / total) * around;
      picture.append(
        circle({
          style: `stroke: ${colour(id)}`,
          'stroke-dasharray': `${part} ${around - part}`,
          'stroke-dashoffset': -done
        })
      );
      done += part;
    });
    picture.append(draw('text', { x: 75, y: 82, class: 'is-number' }, left), draw('text', { x: 75, y: 101 }, left === 1 ? 'task left' : 'tasks left'));
    return picture;
  }

  function drawCharts(plan, today, make, more = []) {
    addStyles();
    const data = chartData(plan, today);
    const swatch = id => {
      const chip = make('i');
      chip.style.background = colour(id);
      return chip;
    };
    const card = (title, children) => make('section', { className: 'planner-chart' }, [make('h3', { text: title }), ...children]);
    const key = make(
      'ul',
      { className: 'planner-key' },
      STATES.map(([id, name]) => make('li', {}, [swatch(id), name, make('b', { text: String(data.counts[id]) })]))
    );
    const bars = rows => {
      const most = Math.max(1, ...rows.map(row => row.total));
      const parts = rows.flatMap(row => {
        const bar = make('div', { className: 'planner-bar' });
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', `${row.name}: ${STATES.map(([id, name]) => `${row.counts[id]} ${name.toLowerCase()}`).join(', ')}`);
        STATES.filter(([id]) => row.counts[id]).forEach(([id, name]) => {
          const part = swatch(id);
          part.style.width = `${(row.counts[id] / most) * 100}%`;
          part.title = `${name}: ${row.counts[id]}`;
          bar.append(part);
        });
        return [make('span', { text: row.name, title: row.name }), bar, make('b', { text: String(row.total) })];
      });
      return [make('div', { className: 'planner-bars' }, parts)];
    };
    return make('div', { className: 'planner-charts' }, [
      card('Status', [make('div', { className: 'planner-ring' }, [ring(data.counts, data.left), key])]),
      card('Bucket', bars(data.buckets)),
      card('Priority', bars(data.priorities)),
      card('Members', bars(data.people)),
      ...more
    ]);
  }

  function drawSchedule({ tasks, today, month, make, openTask, newTask, moveTask, showMonth, freeDay = () => '', tint = () => '' }) {
    addStyles();
    const TYPE = 'application/x-brightdesk-task';
    const { byDay, unscheduled } = schedule(tasks);
    const [year, number] = month.split('-').map(Number);
    const chip = task => {
      const button = make('button', {
        type: 'button',
        className: 'planner-chip',
        text: task.title,
        title: task.title,
        draggable: true
      });
      button.style.setProperty('--chip', colour(stateOf(task, today)));
      button.classList.toggle('is-done', task.progress === 'completed');
      if (tint(task)) button.classList.add('is-tinted', `is-${tint(task)}`);
      button.addEventListener('click', event => {
        event.stopPropagation();
        openTask(task);
      });
      button.addEventListener('dragstart', event => event.dataTransfer.setData(TYPE, task.id));
      return button;
    };
    const takeDrops = (place, date) => {
      place.addEventListener('dragover', event => {
        if (!event.dataTransfer.types.includes(TYPE)) return;
        event.preventDefault();
        place.classList.add('is-over');
      });
      place.addEventListener('dragleave', () => place.classList.remove('is-over'));
      place.addEventListener('drop', event => {
        event.preventDefault();
        moveTask(event.dataTransfer.getData(TYPE), date);
      });
    };
    const days = monthWeeks(year, number - 1)
      .flat()
      .map(day => {
        const time = make('time', {
          text: String(Number(day.date.slice(8))),
          dateTime: day.date
        });
        const cell = make('div', { className: 'planner-day', title: 'Double-click to add a task' }, [time, ...(byDay.get(day.date) || []).map(chip)]);
        cell.classList.toggle('is-outside', !day.inMonth);
        cell.classList.toggle('is-today', day.date === today);
        const free = freeDay(day.date);
        cell.classList.toggle('is-free', Boolean(free));
        if (free && free !== true) time.after(make('small', { className: 'planner-holiday-name', text: free }));
        cell.addEventListener('dblclick', () => newTask(day.date));
        takeDrops(cell, day.date);
        return cell;
      });
    const step = (caption, text, value) => {
      const button = make('button', { type: 'button', text, title: caption });
      button.setAttribute('aria-label', caption);
      button.addEventListener('click', () => showMonth(value));
      return button;
    };
    const shift = by => new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
    const title = monthTitle.title(year, number);
    const aside = make('aside', { className: 'planner-undated' }, [
      make('h3', { text: 'Unscheduled tasks' }),
      ...(unscheduled.length ? unscheduled.map(chip) : [make('p', { text: 'Every task has a date.' })])
    ]);
    takeDrops(aside, '');
    return make('div', { className: 'planner-schedule' }, [
      make('div', { className: 'planner-month' }, [
        make('div', { className: 'planner-month-bar' }, [
          step('Today', 'Today', today.slice(0, 7)),
          step('Month before', '‹', shift(-1)),
          step('Next month', '›', shift(1)),
          make('h3', { text: title })
        ]),
        make(
          'div',
          { className: 'planner-month-names' },
          ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(text => make('span', { text }))
        ),
        make('div', { className: 'planner-month-days' }, days)
      ]),
      aside
    ]);
  }

  return {
    stateOf,
    addStyles,
    countProgress,
    chartData,
    monthWeeks,
    schedule,
    drawCharts,
    drawSchedule
  };
});
