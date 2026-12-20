// Goals, the work of each person, baselines, burndown, colour rules and portfolios. Only the rules: nothing is drawn here.
((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./planner-work'));
  else root.BrightdeskPlannerInsight = factory(root.BrightdeskPlannerWork);
})(typeof window === 'undefined' ? globalThis : window, work => {
  'use strict';

  const { begin, end, shiftDay, daysBetween, isParent, isWorkday, isDay } = work;
  const newId = () => globalThis.crypto.randomUUID();
  const isDone = task => task.progress === 'completed';
  const copy = plan => ({
    ...plan,
    tasks: plan.tasks.map(task => ({ ...task }))
  });
  const isLate = (task, today) => !isDone(task) && Boolean(task.dueDate) && task.dueDate < today;
  // A task with subtasks is only their sum, so it is not counted beside them.
  const single = plan => {
    const parents = new Set(plan.tasks.map(task => task.parent).filter(Boolean));
    return plan.tasks.filter(task => !parents.has(task.id));
  };
  function nameOf(value, what) {
    const name = String(value ?? '')
      .trim()
      .slice(0, 100);
    if (!name) throw new Error(`Give the ${what} a name.`);
    return name;
  }

  /* ---------- goals ---------- */
  const GOAL_STATES = [
    ['', 'Not set'],
    ['on-track', 'On track'],
    ['at-risk', 'At risk'],
    ['behind', 'Behind'],
    ['reached', 'Reached']
  ];
  function cleanGoal({ id, name, due = '', note = '', state = '' }) {
    if (due && !isDay(due)) throw new Error('Choose a date for the goal.');
    if (!GOAL_STATES.some(([key]) => key === state)) throw new Error('Choose a state for the goal.');
    return {
      id: id || newId(),
      name: nameOf(name, 'goal'),
      due,
      note: String(note).trim().slice(0, 2000),
      state
    };
  }
  const addGoal = (plan, input, id) => ({
    ...copy(plan),
    goals: [...(plan.goals || []), cleanGoal({ ...input, id })]
  });
  const updateGoal = (plan, id, patch) => ({
    ...copy(plan),
    goals: (plan.goals || []).map(goal => (goal.id === id ? cleanGoal({ ...goal, ...patch, id }) : goal))
  });
  function deleteGoal(plan, id) {
    const next = {
      ...copy(plan),
      goals: (plan.goals || []).filter(goal => goal.id !== id)
    };
    for (const task of next.tasks) {
      if (!task.goals) continue;
      task.goals = task.goals.filter(other => other !== id);
      if (!task.goals.length) delete task.goals;
    }
    return next;
  }
  function goalCount(plan, id, today) {
    const tasks = plan.tasks.filter(task => task.goals?.includes(id));
    const done = tasks.filter(isDone).length;
    return {
      done,
      all: tasks.length,
      late: tasks.filter(task => isLate(task, today)).length,
      part: tasks.length ? done / tasks.length : 0
    };
  }

  /* ---------- people and their work ---------- */
  const HOURS = 8;
  const MOST_HOURS = 24;
  const peopleOf = task => [
    ...new Set(
      String(task.assignedTo || '')
        .split(/[,;]/)
        .map(name => name.trim())
        .filter(Boolean)
    )
  ];
  const peopleIn = plans => [...new Set(plans.flatMap(plan => plan.tasks.flatMap(peopleOf)))].sort((one, two) => one.localeCompare(two));
  const hoursOf = (plan, name) => plan.capacity?.[name] ?? HOURS;
  function setCapacity(plan, name, hours) {
    const value = Number(hours);
    if (!Number.isFinite(value) || value < 0 || value > MOST_HOURS) throw new Error('A person works 0 to 24 hours a day.');
    const capacity = { ...plan.capacity, [name]: value };
    if (value === HOURS) delete capacity[name];
    return { ...copy(plan), capacity };
  }
  const mondayOf = date => shiftDay(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
  // Without working days of its own, a plan counts Monday to Friday here.
  const isBusyDay = (plan, date) => (plan.calendar ? isWorkday(plan, date) : ![0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay()));
  function daysOf(plan, task) {
    const all = Array.from({ length: Math.min(3660, daysBetween(begin(task), end(task)) + 1) }, (_, index) => shiftDay(begin(task), index));
    const busy = all.filter(date => isBusyDay(plan, date));
    return busy.length ? busy : all;
  }
  function workload(plans, from, count) {
    const weeks = Array.from({ length: count }, (_, index) => shiftDay(mondayOf(from), index * 7));
    const people = peopleIn(plans).map(name => {
      // Somebody in several plans has one working day, so the plan with the fewest hours decides.
      const room = monday =>
        Array.from({ length: 7 }, (_, index) => shiftDay(monday, index)).reduce((sum, date) => {
          const mine = plans.filter(plan => plan.tasks.some(task => peopleOf(task).includes(name)));
          return sum + Math.min(...mine.map(plan => (isBusyDay(plan, date) ? hoursOf(plan, name) : 0)));
        }, 0);
      return {
        name,
        undated: 0,
        withoutEffort: 0,
        weeks: weeks.map(monday => ({
          monday,
          hours: 0,
          room: room(monday),
          tasks: []
        }))
      };
    });
    for (const plan of plans)
      for (const task of single(plan)) {
        if (isDone(task)) continue;
        const names = peopleOf(task);
        for (const person of people.filter(({ name }) => names.includes(name))) {
          if (!task.effort) {
            person.withoutEffort += 1;
            continue;
          }
          const share = task.effort / names.length;
          if (!end(task)) {
            person.undated += share;
            continue;
          }
          const days = daysOf(plan, task);
          for (const week of person.weeks) {
            const inside = days.filter(date => date >= week.monday && date <= shiftDay(week.monday, 6)).length;
            if (!inside) continue;
            week.hours += (share * inside) / days.length;
            week.tasks.push(task.title);
          }
        }
      }
    for (const person of people) for (const week of person.weeks) week.hours = Math.round(week.hours * 10) / 10;
    return { weeks, people };
  }

  /* ---------- baselines ---------- */
  const MOST_BASELINES = 10;
  function keepBaseline(plan, name, now = new Date().toISOString(), id = newId()) {
    const baselines = plan.baselines || [];
    if (baselines.length >= MOST_BASELINES) throw new Error(`A plan keeps at most ${MOST_BASELINES} baselines. Delete one first.`);
    const tasks = Object.fromEntries(
      plan.tasks.map(task => [
        task.id,
        {
          title: task.title,
          start: begin(task),
          end: end(task),
          effort: task.effort || 0
        }
      ])
    );
    return {
      ...copy(plan),
      baselines: [...baselines, { id, name: nameOf(name, 'baseline'), at: now, tasks }]
    };
  }
  const deleteBaseline = (plan, id) => ({
    ...copy(plan),
    baselines: (plan.baselines || []).filter(baseline => baseline.id !== id)
  });
  // How every task stands against the baseline. The days say how much later it ends now.
  function compare(plan, id) {
    const baseline = (plan.baselines || []).find(item => item.id === id);
    if (!baseline) return [];
    const rows = plan.tasks.map(task => {
      const was = baseline.tasks[task.id];
      const now = {
        start: begin(task),
        end: end(task),
        effort: task.effort || 0
      };
      const days = was?.end && now.end ? daysBetween(was.end, now.end) : 0;
      const isMoved = was && (was.start !== now.start || was.end !== now.end);
      const kind = !was ? 'new' : days > 0 ? 'later' : days < 0 ? 'earlier' : isMoved ? 'changed' : 'same';
      return {
        id: task.id,
        title: task.title,
        was: was || null,
        now,
        days,
        kind
      };
    });
    const gone = Object.entries(baseline.tasks)
      .filter(([key]) => !plan.tasks.some(task => task.id === key))
      .map(([key, was]) => ({
        id: key,
        title: was.title,
        was,
        now: null,
        days: 0,
        kind: 'gone'
      }));
    return [...rows, ...gone];
  }

  /* ---------- burndown ---------- */
  const localDay = stamp => new Date(stamp).toLocaleDateString('en-CA');
  function burndown(plan, { today, sprintId = '', unit = 'tasks' }) {
    const sprint = (plan.sprints || []).find(item => item.id === sprintId);
    const tasks = single(plan).filter(task => !sprintId || task.sprintId === sprintId);
    const amount = task => (unit === 'hours' ? task.effort || 0 : 1);
    const total = tasks.reduce((sum, task) => sum + amount(task), 0);
    if (!tasks.length) return { days: [], total: 0 };
    // A task counts from the day it was made, or from its first day when that was earlier.
    const since = task => [task.createdAt ? localDay(task.createdAt) : today, begin(task)].filter(Boolean).sort()[0];
    const doneOn = task => (isDone(task) ? task.doneAt || localDay(task.updatedAt || task.createdAt) : '');
    const first = sprint?.start || tasks.map(since).sort()[0];
    const last = sprint?.end || [today, ...tasks.map(end).filter(Boolean)].sort().at(-1);
    const all = Array.from({ length: Math.min(3660, daysBetween(first, last) + 1) }, (_, index) => shiftDay(first, index));
    const isBusy = date => !plan.calendar || isWorkday(plan, date);
    const steps = Math.max(1, all.slice(1).filter(isBusy).length);
    let passed = 0;
    const days = all.map((date, index) => {
      if (index && isBusy(date)) passed += 1;
      const open = tasks.filter(task => since(task) <= date && !(doneOn(task) && doneOn(task) <= date));
      return {
        date,
        left: date > today ? null : open.reduce((sum, task) => sum + amount(task), 0),
        ideal: 0,
        passed
      };
    });
    const top = days[0].left ?? total;
    for (const day of days) {
      day.ideal = Math.max(0, top * (1 - day.passed / steps));
      delete day.passed;
    }
    return { days, total };
  }

  /* ---------- colour rules ---------- */
  const IS = { is: 'is', not: 'is not' };
  const TEXT = {
    contains: 'contains',
    is: 'is',
    empty: 'is empty',
    filled: 'is filled in'
  };
  const OWN = {
    text: TEXT,
    choice: { ...IS, empty: 'is empty', filled: 'is filled in' },
    number: {
      over: 'is more than',
      under: 'is less than',
      is: 'is',
      empty: 'is empty',
      filled: 'is filled in'
    },
    date: {
      late: 'is over',
      today: 'is today',
      within: 'is in the next days',
      empty: 'is empty',
      filled: 'is filled in'
    },
    yes: { filled: 'is Yes', empty: 'is No' }
  };
  const PROGRESS = [
    ['not-started', 'Not started'],
    ['in-progress', 'In progress'],
    ['completed', 'Completed']
  ];
  const PRIORITY = [
    ['high', 'High'],
    ['normal', 'Normal'],
    ['low', 'Low']
  ];
  // What a rule can look at. The last part gives the choices, when there are any.
  const ruleFields = plan => [
    ['title', 'Task name', { contains: 'contains', is: 'is' }, 'text'],
    [
      'due',
      'Due date',
      {
        late: 'is over',
        today: 'is today',
        within: 'is in the next days',
        empty: 'is empty',
        filled: 'is filled in'
      },
      'number'
    ],
    ['progress', 'Progress', IS, PROGRESS],
    ['priority', 'Priority', IS, PRIORITY],
    ['bucket', 'Bucket', IS, plan.buckets.map(bucket => [bucket.id, bucket.name])],
    ['person', 'Assigned to', TEXT, 'text'],
    ['label', 'Label', { is: 'has', not: 'does not have' }, work.LABELS.map(([id]) => [id, work.labelName(plan, id)])],
    ['milestone', 'Milestone', { filled: 'is Yes', empty: 'is No' }, 'text'],
    ...(plan.fields || []).map(field => [
      `own:${field.id}`,
      field.name,
      OWN[field.type],
      field.options ? field.options.map(option => [option, option]) : field.type === 'text' ? 'text' : 'number'
    ])
  ];
  const needsValue = test => !['late', 'today', 'empty', 'filled'].includes(test);
  function setRules(plan, rules) {
    const colourRules = rules.map(({ id, field, is, value, colour }) => {
      const found = ruleFields(plan).find(([key]) => key === field);
      if (!found || !Object.hasOwn(found[2], is)) throw new Error('Choose what the rule looks at.');
      if (!work.LABELS.some(([key]) => key === colour)) throw new Error('Choose a colour for the rule.');
      const words = String(value ?? '').trim();
      if (needsValue(is) && !words) throw new Error(`Give a value for ${found[1]}.`);
      if (['over', 'under', 'within'].includes(is) && !Number.isFinite(Number(words))) throw new Error(`Write a number for ${found[1]}.`);
      return {
        id: id || newId(),
        field,
        is,
        value: needsValue(is) ? words : '',
        colour
      };
    });
    return { ...copy(plan), colourRules };
  }
  function valueOf(plan, task, field) {
    if (field.startsWith('own:')) return task.fields?.[field.slice(4)];
    return {
      title: task.title,
      due: task.dueDate,
      progress: task.progress,
      priority: task.priority,
      bucket: task.bucketId,
      person: peopleOf(task),
      label: task.labels || [],
      milestone: task.milestone
    }[field];
  }
  function fits(plan, task, rule, today) {
    const field = ruleFields(plan).find(([key]) => key === rule.field);
    if (!field) return false;
    const value = valueOf(plan, task, rule.field);
    const values = [value].flat().filter(item => item !== undefined && item !== '');
    const small = item => String(item).toLocaleLowerCase();
    switch (rule.is) {
      case 'empty':
        return !values.length;
      case 'filled':
        return values.length > 0;
      case 'is':
        return values.some(item => small(item) === small(rule.value));
      case 'not':
        return !values.some(item => small(item) === small(rule.value));
      case 'contains':
        return values.some(item => small(item).includes(small(rule.value)));
      case 'over':
        return value > Number(rule.value);
      case 'under':
        return value < Number(rule.value);
      // What is finished is not late any more.
      case 'late':
        return Boolean(value) && value < today && !isDone(task);
      case 'today':
        return value === today;
      case 'within':
        return Boolean(value) && !isDone(task) && value >= today && value <= shiftDay(today, Number(rule.value));
      default:
        return false;
    }
  }
  const colourOf = (plan, task, today) => (plan.colourRules || []).find(rule => fits(plan, task, rule, today))?.colour || '';

  /* ---------- portfolios ---------- */
  const portfolios = plans => [...new Set(plans.flatMap(plan => plan.portfolios || []))].sort((one, two) => one.localeCompare(two));
  const inPortfolio = (plans, name) => plans.filter(plan => plan.portfolios?.includes(name));
  // Gives a portfolio its name and its plans. Without a name it is taken away. The plans themselves always stay.
  function setPortfolio(plans, name, ids, before = '') {
    const next = before && !name ? '' : nameOf(name, 'portfolio');
    if (next && next !== before && portfolios(plans).some(other => other !== before && other.toLocaleLowerCase() === next.toLocaleLowerCase()))
      throw new Error('There is already a portfolio with that name.');
    return plans.map(plan => {
      const others = (plan.portfolios || []).filter(other => other !== before && other !== next);
      const all = next && ids.includes(plan.id) ? [...others, next] : others;
      const { portfolios: _, ...rest } = plan;
      return all.length ? { ...rest, portfolios: all } : rest;
    });
  }
  function summary(plan, today) {
    const tasks = single(plan);
    const done = tasks.filter(isDone).length;
    const late = tasks.filter(task => isLate(task, today)).length;
    const dated = tasks.filter(task => end(task));
    const hours = list => list.reduce((sum, task) => sum + (task.effort || 0), 0);
    const state = !tasks.length
      ? 'empty'
      : done === tasks.length
        ? 'done'
        : late
          ? 'late'
          : tasks.some(task => task.progress !== 'not-started')
            ? 'on-track'
            : 'not-started';
    return {
      done,
      all: tasks.length,
      part: tasks.length ? done / tasks.length : 0,
      late,
      begin: dated.map(begin).sort()[0] || '',
      end: dated.map(end).sort().at(-1) || '',
      hours: hours(tasks),
      hoursLeft: hours(tasks.filter(task => !isDone(task))),
      state
    };
  }

  return Object.freeze({
    GOAL_STATES,
    HOURS,
    addGoal,
    updateGoal,
    deleteGoal,
    goalCount,
    peopleOf,
    peopleIn,
    hoursOf,
    setCapacity,
    mondayOf,
    workload,
    keepBaseline,
    deleteBaseline,
    compare,
    burndown,
    ruleFields,
    needsValue,
    setRules,
    colourOf,
    portfolios,
    inPortfolio,
    setPortfolio,
    summary,
    single,
    isParent
  });
});
