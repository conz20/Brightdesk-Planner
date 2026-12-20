// The timeline: every task with a date as a bar on a row of days. The sums are kept apart from the drawing.
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BrightdeskPlannerTimeline = api;
})(typeof window === 'undefined' ? globalThis : window, () => {
  'use strict';

  const DAY = 86400000;
  const HEIGHT = 36;
  const SCALES = [
    ['days', 'Days', 38],
    ['weeks', 'Weeks', 17],
    ['months', 'Months', 6]
  ];
  // Days are counted in one fixed time zone, so a clock change never adds or loses one.
  const at = date => Date.parse(`${date}T00:00:00Z`);
  const textOf = time => new Date(time).toISOString().slice(0, 10);
  const daysBetween = (from, to) => Math.round((at(to) - at(from)) / DAY);
  const shiftDay = (date, by) => textOf(at(date) + by * DAY);

  function barsOf(tasks) {
    const dated = tasks.filter(task => task.startDate || task.dueDate);
    return {
      bars: dated.map(task => {
        const from = task.startDate || task.dueDate;
        const to = task.dueDate || task.startDate;
        return { task, from, to, days: daysBetween(from, to) + 1 };
      }),
      undated: tasks.filter(task => !task.startDate && !task.dueDate)
    };
  }
  function rangeOf(bars, today) {
    const first = bars.reduce((early, bar) => (bar.from < early ? bar.from : early), today);
    const last = bars.reduce((late, bar) => (bar.to > late ? bar.to : late), today);
    const from = shiftDay(first, -7);
    const monday = shiftDay(from, -((new Date(at(from)).getUTCDay() + 6) % 7));
    return { from: monday, to: shiftDay(last, 35) };
  }
  function dragged(bar, part, by) {
    const start = shiftDay(bar.from, part === 'end' ? 0 : by);
    const end = shiftDay(bar.to, part === 'start' ? 0 : by);
    if (part === 'start') return { startDate: start > bar.to ? bar.to : start, dueDate: bar.to };
    if (part === 'end') return { startDate: bar.from, dueDate: end < bar.from ? bar.from : end };
    return { startDate: bar.task.startDate ? start : '', dueDate: bar.task.dueDate ? end : '' };
  }

  /* ---------- drawing ---------- */
  function drawBar({ bar, range, width, make, stateOf, today, readDate, openTask, changeTask, slack, colour }) {
    const { task } = bar;
    const part = make('div', {
      className: `planner-line is-${stateOf(task, today)}${task.milestone ? ' is-milestone' : ''}${slack === 0 ? ' is-critical' : ''}${bar.isGroup ? ' is-group' : ''}${colour ? ` is-tinted is-${colour}` : ''}`,
      tabIndex: 0
    });
    part.dataset.taskId = task.id;
    part.setAttribute('role', 'button');
    part.setAttribute('aria-label', `${task.title}, ${readDate(bar.from)} to ${readDate(bar.to)}. Left and Right move it, with Shift they change its end.`);
    const place = (from, to) => {
      part.style.left = `${daysBetween(range.from, from) * width}px`;
      part.style.width = `${(daysBetween(from, to) + 1) * width - 2}px`;
      // A milestone is a diamond in the middle of its day.
      if (task.milestone) {
        part.style.left = `${(daysBetween(range.from, from) + 0.5) * width - 10}px`;
        part.style.width = '20px';
      }
      part.title = `${task.title}: ${from === to ? readDate(from) : `${readDate(from)} – ${readDate(to)}`}${slack === undefined ? '' : slack ? `. It can be ${slack} ${slack === 1 ? 'day' : 'days'} late` : '. On the critical path: it cannot be late'}`;
    };
    place(bar.from, bar.to);
    const steps = task.steps || [];
    if (steps.length) {
      const done = make('i');
      done.style.width = `${(steps.filter(step => step.done).length / steps.length) * 100}%`;
      part.append(done);
    }
    part.append(make('b', { className: 'is-start' }), make('span', { text: task.title }), make('b', { className: 'is-end' }));

    part.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      part.focus();
      part.setPointerCapture(event.pointerId);
      const which =
        task.milestone || bar.isGroup ? 'move' : event.target.className === 'is-start' ? 'start' : event.target.className === 'is-end' ? 'end' : 'move';
      let by = 0;
      const move = now => {
        by = Math.round((now.clientX - event.clientX) / width);
        const next = dragged(bar, which, by);
        place(next.startDate || next.dueDate, next.dueDate || next.startDate);
      };
      const finish = () => {
        part.removeEventListener('pointermove', move);
        if (by) changeTask(task.id, dragged(bar, which, by));
        else openTask(task);
      };
      part.addEventListener('pointermove', move);
      part.addEventListener('pointerup', finish, { once: true });
      part.addEventListener(
        'pointercancel',
        () => {
          part.removeEventListener('pointermove', move);
          part.removeEventListener('pointerup', finish);
          place(bar.from, bar.to);
        },
        { once: true }
      );
    });
    part.addEventListener('keydown', event => {
      if (event.key === 'Enter') openTask(task);
      const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!by || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      event.stopPropagation();
      changeTask(task.id, dragged(bar, event.shiftKey && !task.milestone && !bar.isGroup ? 'end' : 'move', by));
    });
    return part;
  }

  // Lines from the end of one task to the beginning of the next, round the corners.
  function drawLinks({ plan, places, height, all, width, slacks }) {
    const space = 'http://www.w3.org/2000/svg';
    const picture = document.createElementNS(space, 'svg');
    picture.setAttribute('class', 'planner-links');
    picture.setAttribute('width', all * width);
    picture.setAttribute('height', height);
    picture.setAttribute('aria-hidden', 'true');
    for (const task of plan.tasks)
      for (const id of task.waits || []) {
        const [from, to] = [places.get(id), places.get(task.id)];
        if (!from || !to) continue;
        const [x1, y1, x2, y2] = [from.end, from.y, to.start, to.y];
        const line = x2 - x1 >= 14 ? `M${x1} ${y1}H${x2 - 8}V${y2}H${x2}` : `M${x1} ${y1}h7V${y1 + (y2 > y1 ? 18 : -18)}H${x2 - 9}V${y2}H${x2}`;
        const part = document.createElementNS(space, 'path');
        part.setAttribute('d', `${line}M${x2 - 5} ${y2 - 4}L${x2} ${y2}L${x2 - 5} ${y2 + 4}`);
        const isCritical = slacks?.get(id) === 0 && slacks.get(task.id) === 0;
        if (isCritical) part.setAttribute('class', 'is-critical');
        // The critical path lies on top of the other lines.
        if (isCritical) picture.append(part);
        else picture.prepend(part);
      }
    return picture;
  }

  function heads(range, width, scale, today, make) {
    const all = daysBetween(range.from, range.to) + 1;
    const months = [];
    const days = [];
    for (let index = 0; index < all; index += 1) {
      const date = shiftDay(range.from, index);
      const day = new Date(at(date));
      if (!index || day.getUTCDate() === 1) months.push({ date, days: 0 });
      months.at(-1).days += 1;
      const isMonday = day.getUTCDay() === 1;
      if (scale === 'months' || (scale === 'weeks' && !isMonday)) continue;
      const cell = make('span', { text: String(day.getUTCDate()) });
      cell.style.left = `${index * width}px`;
      cell.style.width = `${scale === 'weeks' ? width * 7 : width}px`;
      cell.classList.toggle('is-today', date === today);
      cell.classList.toggle('is-week', scale === 'weeks');
      days.push(cell);
    }
    const top = months.map(month => {
      const name = new Date(`${month.date}T12:00:00`).toLocaleDateString(undefined, {
        month: month.days < 12 ? 'short' : 'long',
        ...(month.days >= 20 ? { year: 'numeric' } : {})
      });
      const cell = make('b', {}, [make('em', { text: month.days * width > 34 ? name : '' })]);
      cell.style.width = `${month.days * width}px`;
      return cell;
    });
    const row = make('div', { className: 'planner-line-head' }, [make('div', {}, top), make('div', { className: 'is-days' }, days)]);
    row.style.width = `${all * width}px`;
    return { row, all };
  }

  function draw({
    plan,
    tasks,
    today,
    scale,
    make,
    stateOf,
    readDate,
    openTask,
    changeTask,
    setScale,
    slacks,
    showCritical,
    rowsOf,
    colourOf = () => '',
    isFree,
    ghosts = new Map(),
    tools = []
  }) {
    const width = SCALES.find(([id]) => id === scale)[2];
    const { bars, undated } = barsOf(tasks);
    const range = rangeOf(bars, today);
    // The days fill a wide window, however little work there is.
    for (const ghost of ghosts.values())
      if (ghost.start && ghost.start < range.from) range.from = shiftDay(range.from, -7 * Math.ceil(daysBetween(ghost.start, range.from) / 7));
    const least = shiftDay(range.from, Math.ceil(1800 / width));
    if (range.to < least) range.to = least;
    const { row, all } = heads(range, width, scale, today, make);
    const names = [];
    const lines = [];
    const places = new Map();
    for (const bucket of plan.buckets) {
      const inside = bars.filter(bar => bar.task.bucketId === bucket.id).sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
      const own = rowsOf ? rowsOf(inside) : inside;
      if (!own.length) continue;
      names.push(make('h4', { text: bucket.name }));
      lines.push(make('div', { className: 'planner-line-row is-bucket' }));
      for (const bar of own) {
        const name = make('button', {
          type: 'button',
          text: bar.task.title,
          title: bar.task.title
        });
        if (bar.depth) name.style.paddingLeft = `${22 + bar.depth * 14}px`;
        name.classList.toggle('is-group', bar.isGroup === true);
        name.addEventListener('click', () => openTask(bar.task));
        names.push(name);
        const before = ghosts.get(bar.task.id);
        const ghost = before?.end
          ? make('div', { className: 'planner-ghost', title: `In the baseline: ${readDate(before.start)} – ${readDate(before.end)}` })
          : null;
        if (ghost) {
          ghost.style.left = `${daysBetween(range.from, before.start) * width}px`;
          ghost.style.width = `${(daysBetween(before.start, before.end) + 1) * width - 2}px`;
        }
        const { id, milestone } = bar.task;
        const middle = (daysBetween(range.from, bar.from) + 0.5) * width;
        places.set(id, {
          y: lines.length * HEIGHT + 17.5,
          start: milestone ? middle - 12 : daysBetween(range.from, bar.from) * width,
          end: milestone ? middle + 12 : (daysBetween(range.from, bar.to) + 1) * width - 2
        });
        lines.push(
          make('div', { className: 'planner-line-row' }, [
            ...(ghost ? [ghost] : []),
            drawBar({
              colour: colourOf(bar.task),
              bar,
              range,
              width,
              make,
              stateOf,
              today,
              readDate,
              openTask,
              changeTask,
              slack: slacks?.get(bar.task.id)
            })
          ])
        );
      }
    }
    const body = make('div', { className: 'planner-line-body' }, lines);
    body.style.width = `${all * width}px`;
    body.style.setProperty('--week', `${width * 7}px`);
    body.style.setProperty('--day', `${width}px`);
    const now = make('div', { className: 'planner-line-today' });
    now.style.left = `${(daysBetween(range.from, today) + 0.5) * width}px`;
    if (isFree) {
      // The days of this plan that are not worked, in place of the weekends.
      body.classList.add('is-own-week');
      for (let index = 0; index < all; index += 1) {
        const words = isFree(shiftDay(range.from, index));
        if (!words) continue;
        const free = make('div', { className: 'planner-line-free', title: words === true ? '' : words });
        free.style.left = `${index * width}px`;
        free.style.width = `${width}px`;
        body.prepend(free);
      }
    }
    body.append(now, drawLinks({ plan, places, height: lines.length * HEIGHT, all, width, slacks }));
    const days = make('div', { className: 'planner-line-days' }, [row, body]);
    const side = make('div', { className: 'planner-line-names' }, [make('div', { className: 'planner-line-corner' }), ...names]);
    const scroll = make('div', { className: 'planner-line-scroll' }, [side, days]);
    const choose = SCALES.map(([id, caption]) => {
      const button = make('button', { type: 'button', text: caption });
      button.setAttribute('aria-pressed', String(id === scale));
      button.addEventListener('click', () => setScale(id));
      return button;
    });
    const toToday = make('button', { type: 'button', text: 'Today' });
    const showToday = () => {
      scroll.scrollLeft = Math.max(0, daysBetween(range.from, today) * width - 220);
    };
    toToday.addEventListener('click', showToday);
    const critical = make('button', {
      type: 'button',
      className: 'planner-critical',
      text: 'Critical path',
      title: 'Show the tasks that cannot be late without moving the end of the plan'
    });
    critical.setAttribute('aria-pressed', String(Boolean(slacks)));
    critical.addEventListener('click', () => showCritical(!slacks));
    const rest = undated.map(task => {
      const chip = make('button', {
        type: 'button',
        className: 'planner-chip',
        text: task.title,
        title: 'Give this task a date'
      });
      chip.style.setProperty('--chip', `var(--plan-${stateOf(task, today)})`);
      chip.addEventListener('click', () => openTask(task));
      return chip;
    });
    const box = make('div', { className: 'planner-timeline' }, [
      make('div', { className: 'planner-month-bar' }, [toToday, make('span', { className: 'planner-scales' }, choose), critical, ...tools]),
      bars.length
        ? scroll
        : make('p', {
            text: 'Give a task a start or due date to see it on the timeline.'
          }),
      ...(rest.length ? [make('div', { className: 'planner-line-rest' }, [make('b', { text: 'Without a date' }), ...rest])] : [])
    ]);
    return { box, scroll, showToday };
  }

  return {
    HEIGHT,
    SCALES,
    barsOf,
    daysBetween,
    shiftDay,
    rangeOf,
    dragged,
    draw
  };
});
