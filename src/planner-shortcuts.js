// The keyboard shortcuts of Brightdesk Planner. They follow the keys people already know from similar programs.
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.BrightdeskPlannerShortcuts = api;
    root.BrightdeskShortcuts.begin({
      name: 'Brightdesk Planner',
      groups: api.groups,
      window: { work: '#planner-wrap', say: words => root.BrightdeskFrame.showMessage(words) }
    });
  }
})(typeof window === 'undefined' ? globalThis : window, () => {
  'use strict';

  const ui = () => window.BrightdeskPlannerUI;
  const idOf = () => document.activeElement?.closest('[data-task-id]')?.dataset.taskId;
  const onTask = () => Boolean(idOf());
  const onCard = event => event.target.matches?.('.planner-task-card') === true;
  const task = () =>
    ui()
      .current()
      .tasks.find(item => item.id === idOf());
  const focusTask = id =>
    [...document.querySelectorAll(`#planner-wrap [data-task-id="${CSS.escape(id)}"]`)].find(item => item.getClientRects().length)?.focus();
  const tool = id => BrightdeskProductWindow.tool(id);
  const view = id => document.querySelector(`[data-planner-view="${id}"]`).click();
  function change(patch) {
    const { id } = task();
    ui().updateTask(id, patch);
    ui().render();
    focusTask(id);
  }
  const details = () => document.activeElement.closest('[data-task-id]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  const done = () => change({ progress: task().progress === 'completed' ? 'not-started' : 'completed' });
  function shift(by) {
    const { buckets } = ui().current();
    const next = buckets[buckets.findIndex(bucket => bucket.id === task().bucketId) + by];
    if (next) change({ bucketId: next.id });
  }
  function step(by) {
    const cards = [...document.querySelectorAll('#planner-wrap .planner-task-card')].filter(card => card.getClientRects().length);
    cards[cards.indexOf(document.activeElement) + by]?.focus();
  }

  // The first task in the bucket beside this one, so every bucket can be reached without a mouse.
  function bucket(by) {
    const { buckets, tasks } = ui().current();
    const now = buckets.findIndex(item => item.id === task().bucketId);
    for (let at = now + by; buckets[at]; at += by) {
      const first = tasks.find(item => item.bucketId === buckets[at].id && document.querySelector(`#planner-wrap [data-task-id="${CSS.escape(item.id)}"]`));
      if (first) return focusTask(first.id);
    }
  }

  const groups = [
    {
      name: 'Tasks',
      entries: [
        { keys: 'Mod+N', does: 'Add task', press: 'Add task' },
        { keys: 'Alt+I', does: 'Open the details of this task', run: details, when: onTask },
        { keys: 'Mod+D', does: 'Mark as done or not done', run: done, when: onTask },
        { keys: 'Mod+ArrowRight', does: 'Move to the next bucket', run: () => shift(1), when: onTask },
        { keys: 'Mod+ArrowLeft', does: 'Move to the bucket before', run: () => shift(-1), when: onTask },
        { keys: 'ArrowDown', does: 'Next task', run: () => step(1), when: onCard },
        { keys: 'ArrowUp', does: 'Previous task', run: () => step(-1), when: onCard },
        { keys: 'ArrowRight', does: 'First task in the next bucket', run: () => bucket(1), when: onCard },
        { keys: 'ArrowLeft', does: 'First task in the bucket before', run: () => bucket(-1), when: onCard }
      ]
    },
    {
      name: 'Plans',
      entries: [
        { keys: 'Mod+Shift+N', does: 'New plan', press: 'New plan' },
        { keys: 'Mod+Shift+B', does: 'Add bucket', press: 'Add bucket' },
        { keys: 'F2', does: 'Rename this plan', press: 'Rename plan' },
        { keys: 'Mod+Shift+F', does: 'Fields of this plan', press: 'Fields' },
        { keys: 'Mod+Shift+X', does: 'Export', press: 'Export' },
        { keys: 'Mod+Shift+M', does: 'Change the chosen tasks', run: () => tool('change') },
        { keys: 'Mod+Delete', does: 'Delete the chosen tasks', run: () => tool('delete') },
        { keys: 'Mod+Shift+H', does: 'Working days and holidays', run: () => tool('days') },
        { keys: 'Mod+Shift+R', does: 'Colour rules', run: () => tool('colours') },
        { keys: 'Mod+Shift+L', does: 'Baselines', run: () => tool('baselines') },
        { keys: 'Mod+Shift+P', does: 'New portfolio', run: () => tool('portfolio') },
        { keys: 'Mod+Shift+O', does: 'Open a Microsoft Project file', run: () => tool('project') }
      ]
    },
    {
      name: 'View and find',
      entries: [
        { keys: 'Mod+1', does: 'Board', run: () => view('board') },
        { keys: 'Mod+2', does: 'Grid', run: () => view('grid') },
        { keys: 'Mod+3', does: 'Schedule', run: () => view('schedule') },
        { keys: 'Mod+4', does: 'Charts', run: () => view('charts') },
        { keys: 'Mod+5', does: 'Timeline', run: () => view('timeline') },
        { keys: 'Mod+6', does: 'Sprints', run: () => view('sprints') },
        { keys: 'Mod+7', does: 'People and workload', run: () => view('people') },
        { keys: 'Mod+8', does: 'Goals', run: () => view('goals') },
        { keys: 'Mod+F', does: 'Search this plan', run: () => document.querySelector('.bd-search').focus() },
        { keys: 'Mod+Shift+E', does: 'Email as text', run: () => void BrightdeskFrame.email(false) }
      ]
    }
  ];
  return Object.freeze({ groups });
});
