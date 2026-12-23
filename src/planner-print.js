// What Brightdesk Planner can print: every task, a short list, the ticked tasks, a month calendar, or the details of each task.
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BrightdeskPlannerPrint = api;
})(typeof window === 'undefined' ? globalThis : window, () => {
  'use strict';

  // A date such as 2026-12-24 stays on one line in a narrow column.
  const whole = value => (typeof value === 'string' ? value.replace(/^(\d{4})-(\d\d)-(\d\d)$/, '$1\u2011$2\u2011$3') : value);

  const dayOf = (year, month, day) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);

  // The weeks of a month, Monday first, each day with the tasks that are due on it.
  function calendar(tasks, month) {
    const [year, number] = month.split('-').map(Number);
    const before = (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
    return Array.from({ length: Math.ceil((before + days) / 7) }, (_, week) =>
      Array.from({ length: 7 }, (_, at) => {
        const day = week * 7 + at - before + 1;
        if (day < 1 || day > days) return '';
        const date = dayOf(year, number - 1, day);
        return [String(day), ...tasks.filter(task => task.dueDate === date).map(task => `${task.progress === 'completed' ? '☑' : '☐'} ${task.title}`)].join(
          '\n'
        );
      })
    );
  }

  // `headings(plan)` and `row(plan, task)` hold every detail of a task, its title first.
  function create({ make, printTable, current, chosen, headings, rows, progress, month }) {
    let scope = null;
    const ticked = () => (current() ? current().tasks.filter(task => chosen().has(task.id)) : []);

    function scopes() {
      if (!current()) return [];
      return [
        { id: 'all', caption: 'Print all tasks', landscape: true },
        { id: 'short', caption: 'Print a short list', note: 'Names, people, dates and progress', landscape: false },
        ...(ticked().length ? [{ id: 'chosen', caption: 'Print chosen tasks', drawing: 'onePage', landscape: true }] : []),
        { id: 'calendar', caption: 'Print a month calendar', landscape: true },
        { id: 'details', caption: 'Print details', note: 'One after another, with every field', landscape: false }
      ];
    }

    // Columns that nobody filled in only take room from the others.
    function everything(plan, tasks) {
      const names = headings(plan);
      const lines = rows(plan, tasks);
      const used = names.map((_, at) => at === 0 || lines.some(line => String(line[at] ?? '').trim()));
      const only = line => line.filter((_, at) => used[at]);
      return printTable(
        only(names),
        lines.map(line => only(line).map(whole))
      );
    }

    const short = tasks =>
      printTable(
        ['Task', 'Assigned to', 'Start', 'Due', 'Progress'],
        tasks.map(task => [task.title, task.assignedTo, whole(task.startDate), whole(task.dueDate), progress[task.progress]])
      );

    function drawCalendar(plan) {
      const at = month();
      const [year, number] = at.split('-').map(Number);
      // 1 January 2024 was a Monday.
      const names = Array.from({ length: 7 }, (_, day) =>
        new Date(2024, 0, 1 + day).toLocaleDateString(undefined, {
          weekday: 'short'
        })
      );
      const table = printTable(names, calendar(plan.tasks, at));
      table.style.tableLayout = 'fixed';
      table.querySelectorAll('td').forEach(day => Object.assign(day.style, { height: '64px', whiteSpace: 'pre-wrap' }));
      // Nothing is left out without saying so.
      const others = plan.tasks.filter(task => !task.dueDate?.startsWith(at));
      return [
        make('h2', {
          text: new Date(year, number - 1, 1).toLocaleDateString(undefined, {
            month: 'long',
            year: 'numeric'
          })
        }),
        table,
        ...(others.length ? [make('p', { text: `Not due in this month: ${others.map(task => task.title).join(', ')}` })] : [])
      ];
    }

    function details(plan, tasks) {
      const names = headings(plan).slice(1);
      return tasks.flatMap(task => {
        const [title, ...values] = rows(plan, [task])[0];
        // Only what is filled in, so a task takes no more paper than it needs.
        const filled = names.map((name, at) => [name, values[at]]).filter(([, value]) => String(value ?? '').trim());
        return [make('h2', { text: title }), make('p', { text: task.description || '' }), printTable(['Field', 'Value'], filled)];
      });
    }

    function printed() {
      const plan = current();
      if (!plan) return [make('h1', { text: 'Plans' })];
      const title = make('h1', { text: plan.title });
      const some = ticked();
      if (scope === 'calendar') return [title, ...drawCalendar(plan)];
      if (scope === 'details') return [title, ...details(plan, some.length ? some : plan.tasks)];
      if (scope === 'short') return [title, short(plan.tasks)];
      return [title, everything(plan, scope === 'chosen' && some.length ? some : plan.tasks)];
    }

    return Object.freeze({ scopes, choose: id => (scope = id), printed });
  }

  return Object.freeze({ create, calendar });
});
