// The checklist, files and comments of one task, under its boxes in the side pane.
window.BrightdeskPlannerDetails = (() => {
  'use strict';

  const MOST = 25;
  const MEGABYTE = 1024 * 1024;

  function create({ frame, ui, openLabels, openFields, onTask, openTask }) {
    const { make, icon } = frame;
    const store = window.BrightdeskPlannerFiles;
    const part = make('div', { className: 'planner-more', hidden: true });
    let taskId = '';

    const task = () =>
      ui()
        .current()
        ?.tasks.find(item => item.id === taskId);
    function change(action, focus) {
      ui().change(action);
      draw();
      if (focus) part.querySelector(`[aria-label="${CSS.escape(focus)}"]`)?.focus();
    }
    const small = (caption, drawing, action, disabled = false) => {
      const button = make('button', { type: 'button', className: 'planner-x', title: caption, disabled }, [icon(drawing, 14)]);
      button.setAttribute('aria-label', caption);
      button.addEventListener('click', action);
      return button;
    };

    function drawSteps({ steps = [] }) {
      const rows = steps.map((step, index) => {
        const tick = make('input', { type: 'checkbox', checked: step.done });
        tick.setAttribute('aria-label', `Done: ${step.text}`);
        tick.addEventListener('change', () => change((service, plan) => service.updateStep(plan, taskId, step.id, { done: tick.checked })));
        const words = make('input', {
          type: 'text',
          value: step.text,
          maxLength: 240
        });
        words.setAttribute('aria-label', `Step ${index + 1}`);
        words.addEventListener('change', () => change((service, plan) => service.updateStep(plan, taskId, step.id, { text: words.value })));
        return make('div', { className: `planner-step${step.done ? ' is-done' : ''}` }, [
          tick,
          words,
          small(`Move step ${index + 1} up`, 'up', () => change((service, plan) => service.moveStep(plan, taskId, step.id, -1)), index === 0),
          small(`Delete step ${index + 1}`, 'close', () => change((service, plan) => service.removeStep(plan, taskId, step.id)))
        ]);
      });
      const add = make('input', {
        type: 'text',
        maxLength: 240,
        placeholder: 'Add an item'
      });
      add.setAttribute('aria-label', 'New checklist item');
      const keep = focus => add.value.trim() && change((service, plan) => service.addStep(plan, taskId, add.value), focus);
      add.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        keep('New checklist item');
      });
      add.addEventListener('change', () => add.isConnected && keep());
      const done = steps.filter(step => step.done).length;
      return [
        make('h3', {
          text: steps.length ? `Checklist ${done} of ${steps.length}` : 'Checklist'
        }),
        ...rows,
        add
      ];
    }

    async function attach(box) {
      const id = taskId;
      const chosen = [...box.files];
      const large = chosen.find(file => file.size > MOST * MEGABYTE);
      if (large) return frame.showMessage(`${large.name} is larger than ${MOST} MB`);
      try {
        const kept = await Promise.all(chosen.map(store.keep));
        change((service, plan) => service.addFiles(plan, id, kept));
      } catch (error) {
        frame.showMessage(error.message);
      }
      return undefined;
    }
    function drawFiles({ files = [] }) {
      const rows = files.map(file => {
        const open = make(
          'button',
          {
            type: 'button',
            className: 'planner-file',
            title: `Save ${file.name}`
          },
          [icon('page', 15), make('span', { text: file.name })]
        );
        open.addEventListener('click', () => store.save(file).catch(error => frame.showMessage(error.message)));
        return make('div', { className: 'planner-step' }, [
          open,
          small(`Take out ${file.name}`, 'close', () => change((service, plan) => service.removeFile(plan, taskId, file.id)))
        ]);
      });
      const box = make('input', { type: 'file', multiple: true });
      box.setAttribute('aria-label', 'Attach files');
      box.addEventListener('change', () => void attach(box));
      return [
        make('h3', { text: 'Attachments' }),
        ...rows,
        box,
        make('small', {
          text: `Up to ${MOST} MB each. Files stay on this device.`
        })
      ];
    }

    function drawComments({ comments = [] }) {
      const rows = comments.map(comment =>
        make('div', { className: 'planner-comment' }, [
          make('p', { text: comment.text }),
          make('small', {
            text: new Date(comment.at).toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short'
            })
          }),
          small('Delete comment', 'close', () => {
            if (window.confirm('Delete this comment?')) change((service, plan) => service.deleteComment(plan, taskId, comment.id));
          })
        ])
      );
      const box = make('textarea', { rows: 2, placeholder: 'Write a comment' });
      box.setAttribute('aria-label', 'New comment');
      const add = make('button', {
        type: 'button',
        className: 'secondary',
        text: 'Add comment'
      });
      add.addEventListener('click', () => change((service, plan) => service.addComment(plan, taskId, box.value)));
      return [make('h3', { text: 'Comments' }), ...rows, box, add];
    }

    function draw() {
      const now = task();
      part.hidden = !now;
      if (now) onTask(now);
      const more = now ? window.BrightdeskPlannerTaskMore.draw({ plan: ui().current(), task: now, change, small, openLabels, openFields }) : [];
      const parts = window.BrightdeskPlannerParts;
      const isOpen = part.querySelector('.planner-history')?.open;
      const context = { plan: ui().current(), task: now, change, openTask };
      part.replaceChildren(
        ...(now ? parts.structure(context) : []),
        ...more,
        ...(now ? [...drawSteps(now), ...drawFiles(now), ...drawComments(now), ...parts.history(context)] : [])
      );
      if (isOpen && now) part.querySelector('.planner-history').open = true;
    }
    return {
      part,
      show(id) {
        taskId = id || '';
        draw();
      }
    };
  }

  return Object.freeze({ create });
})();
