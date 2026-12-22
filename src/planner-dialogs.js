// The windows for a new plan, the names of the labels, the fields of a plan, and a sprint.
window.BrightdeskPlannerDialogs = (() => {
  'use strict';

  const KEY = 'brightdesk-planner-templates-v1';
  const work = window.BrightdeskPlannerWork;
  const templates = window.BrightdeskPlannerTemplates;
  const { make, icon, dialog, showMessage } = window.BrightdeskFrame;

  /* ---------- templates of your own ---------- */
  function readOwn() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      console.warn('The saved templates could not be read.', error);
      return [];
    }
  }
  const writeOwn = list => localStorage.setItem(KEY, JSON.stringify(list));
  function keepTemplate(plan) {
    const name = make('input', {
      type: 'text',
      value: plan.title,
      maxLength: 160
    });
    dialog({
      title: 'Save as a template',
      content: [
        make('label', {}, ['Name of the template', name]),
        make('p', {
          className: 'planner-note',
          text: 'Buckets, tasks, labels, fields and sprints are kept. Comments, attachments and progress are not.'
        })
      ],
      action: 'Save',
      onAction: () => {
        if (!name.value.trim()) return 'Give the template a name.';
        try {
          const kept = templates.build(plan, {
            title: name.value,
            start: today()
          });
          writeOwn([...readOwn().filter(other => other.title !== kept.title), kept]);
        } catch (error) {
          return `The template could not be saved: ${error.message}`;
        }
        showMessage('Template saved. You find it under New plan.');
        return undefined;
      }
    });
    name.select();
  }
  const today = () => new Date().toLocaleDateString('en-CA');

  /* ---------- a new plan ---------- */
  // A small board with as many cards as the template has.
  const picture = buckets =>
    make(
      'i',
      { className: 'planner-template-picture' },
      buckets.slice(0, 4).map(count =>
        make(
          'span',
          {},
          Array.from({ length: Math.min(4, count) + 1 }, () => make('b'))
        )
      )
    );
  // A ready-made plan that starts today, with its own name.
  const readyPlan = id => templates.build(templates.ready(id), { title: templates.items.find(item => item.id === id).name, start: today() });
  function newPlan(add) {
    let chosen = null;
    let isOwnName = false;
    const name = make('input', {
      type: 'text',
      maxLength: 160,
      placeholder: 'Name of the plan'
    });
    name.addEventListener('input', () => {
      isOwnName = name.value.trim() !== '';
    });
    const start = make('input', { type: 'date', value: today() });
    const when = make('label', { hidden: true }, ['First day', start]);
    const list = make('div', { className: 'planner-templates' });
    const card = (source, title, about, drawing) => {
      const button = make('button', { type: 'button', className: 'planner-template' }, [drawing, make('b', { text: title }), make('small', { text: about })]);
      button.setAttribute('aria-pressed', String(source === chosen));
      button.addEventListener('click', () => {
        chosen = source;
        list.querySelectorAll('.planner-template').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
        when.hidden = !source;
        if (!isOwnName) name.value = source ? title : '';
      });
      button.addEventListener('dblclick', () => (name.value.trim() ? button.form.requestSubmit() : name.focus()));
      return button;
    };
    const blank = Object.assign(window.BrightdeskTemplateGallery.small('blank'), { className: 'planner-template-shot' });
    list.append(
      card(null, 'Blank plan', 'One bucket and nothing else', blank),
      ...templates.LIST.map(item =>
        card(
          () => templates.ready(item.id),
          item.name,
          item.about,
          Object.assign(window.BrightdeskTemplateGallery.small(item.id), { className: 'planner-template-shot' })
        )
      )
    );
    for (const own of readOwn()) {
      const tasks = own.tasks.length;
      const part = card(
        () => own,
        own.title,
        `Your template, ${tasks} ${tasks === 1 ? 'task' : 'tasks'}`,
        picture(own.buckets.map(bucket => own.tasks.filter(task => task.bucketId === bucket.id).length))
      );
      const remove = make(
        'button',
        {
          type: 'button',
          className: 'planner-x',
          title: 'Delete this template'
        },
        [icon('trash', 15)]
      );
      remove.setAttribute('aria-label', `Delete the template ${own.title}`);
      remove.addEventListener('click', () => {
        if (!window.confirm(`Delete the template ${own.title}? Plans made from it stay.`)) return;
        writeOwn(readOwn().filter(other => other.id !== own.id));
        if (part.getAttribute('aria-pressed') === 'true') list.querySelector('.planner-template').click();
        part.parentElement.remove();
      });
      list.append(make('div', { className: 'planner-own-template' }, [part, remove]));
    }
    const box = dialog({
      title: 'New plan',
      content: [make('div', { className: 'planner-new-top' }, [make('label', {}, ['Name', name]), when]), list],
      action: 'Create',
      onAction: () => {
        if (!name.value.trim()) {
          name.focus();
          return 'Give the plan a name.';
        }
        if (chosen && !start.value) return 'Choose the first day.';
        add(
          chosen
            ? templates.build(chosen(), {
                title: name.value,
                start: start.value
              })
            : window.BrightdeskPlannerService.createPlan({ title: name.value })
        );
        return undefined;
      }
    });
    box.classList.add('planner-new-dialog');
    name.focus();
  }

  /* ---------- names of the labels ---------- */
  function nameLabels(ui) {
    const plan = ui.current();
    const boxes = work.LABELS.map(([id, colour]) => {
      const box = make('input', {
        type: 'text',
        value: plan.labelNames?.[id] || '',
        placeholder: colour,
        maxLength: 40
      });
      box.setAttribute('aria-label', `Name of the ${colour.toLowerCase()} label`);
      return [id, box];
    });
    const rows = boxes.map(([id, box]) => make('div', { className: 'planner-label-row' }, [make('i', { className: `planner-dot is-${id}` }), box]));
    dialog({
      title: 'Labels in this plan',
      content: [make('div', { className: 'planner-label-rows' }, rows)],
      action: 'Save',
      onAction: () => void ui.change((service, now) => boxes.reduce((next, [id, box]) => service.renameLabel(next, id, box.value), now))
    });
  }

  /* ---------- fields of the plan ---------- */
  function editFields(ui) {
    const list = make('div', { className: 'planner-field-rows' });
    const problem = make('p', { className: 'bd-problem' });
    problem.setAttribute('role', 'alert');
    const attempt = action => {
      problem.textContent = '';
      try {
        // The rules are tried first, so that the reason can be shown here.
        action(window.BrightdeskPlannerService, ui.current());
      } catch (error) {
        problem.textContent = error.message;
        return false;
      }
      ui.change(action);
      draw();
      return true;
    };
    const kindOf = type => work.FIELD_TYPES.find(([id]) => id === type)[1];
    function draw() {
      const rows = (ui.current().fields || []).map(field => {
        const name = make('input', {
          type: 'text',
          value: field.name,
          maxLength: 60
        });
        name.setAttribute('aria-label', `Name of the field ${field.name}`);
        name.addEventListener(
          'change',
          () => attempt((service, plan) => service.updateField(plan, field.id, { name: name.value })) || (name.value = field.name)
        );
        const parts = [name, make('span', { text: kindOf(field.type) })];
        if (field.options) {
          const options = make('input', {
            type: 'text',
            value: field.options.join(', ')
          });
          options.setAttribute('aria-label', `Choices of ${field.name}`);
          options.addEventListener(
            'change',
            () =>
              attempt((service, plan) =>
                service.updateField(plan, field.id, {
                  options: options.value.split(',')
                })
              ) || (options.value = field.options.join(', '))
          );
          parts.push(options);
        }
        const remove = make(
          'button',
          {
            type: 'button',
            className: 'planner-x',
            title: 'Delete this field'
          },
          [icon('trash', 15)]
        );
        remove.setAttribute('aria-label', `Delete the field ${field.name}`);
        remove.addEventListener('click', () => {
          if (window.confirm(`Delete the field ${field.name} and what is written in it?`)) attempt((service, plan) => service.deleteField(plan, field.id));
        });
        return make('div', { className: 'planner-field-row' }, [...parts, remove]);
      });
      list.replaceChildren(
        ...(rows.length
          ? rows
          : [
              make('p', {
                className: 'planner-note',
                text: 'This plan has no fields of its own yet. A field is shown in the details of every task and in Grid.'
              })
            ])
      );
    }
    const name = make('input', {
      type: 'text',
      placeholder: 'Name, such as Cost',
      maxLength: 60
    });
    name.setAttribute('aria-label', 'Name of the new field');
    const type = make(
      'select',
      {},
      work.FIELD_TYPES.map(([id, text]) => make('option', { value: id, text }))
    );
    type.setAttribute('aria-label', 'Kind of the new field');
    const options = make('input', {
      type: 'text',
      placeholder: 'Choices, with a comma between them',
      hidden: true
    });
    options.setAttribute('aria-label', 'Choices of the new field');
    type.addEventListener('change', () => {
      options.hidden = type.value !== 'choice';
    });
    const add = make('button', { type: 'button', text: 'Add field' });
    const addNow = () => {
      if (
        !attempt((service, plan) =>
          service.addField(plan, {
            name: name.value,
            type: type.value,
            options: options.value.split(',')
          })
        )
      )
        return;
      name.value = options.value = '';
      name.focus();
    };
    add.addEventListener('click', addNow);
    for (const part of [name, options])
      part.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        addNow();
      });
    draw();
    dialog({
      title: 'Fields of this plan',
      content: [list, make('div', { className: 'planner-field-new' }, [name, type, add, options]), problem]
    }).classList.add('planner-fields-dialog');
    name.focus();
  }

  /* ---------- a sprint ---------- */
  function editSprint(ui, sprint) {
    const value = sprint || work.suggestSprint(ui.current(), today());
    const name = make('input', {
      type: 'text',
      value: value.name,
      maxLength: 60
    });
    const start = make('input', { type: 'date', value: value.start });
    const end = make('input', { type: 'date', value: value.end });
    // Another first day takes the last day along, so the sprint keeps its length.
    let before = value.start;
    start.addEventListener('change', () => {
      if (start.value && before && end.value) end.value = work.shiftDay(end.value, work.daysBetween(before, start.value));
      before = start.value || before;
    });
    dialog({
      title: sprint ? 'Change sprint' : 'New sprint',
      content: [
        make('label', {}, ['Name', name]),
        make('div', { className: 'planner-new-top' }, [make('label', {}, ['First day', start]), make('label', {}, ['Last day', end])])
      ],
      action: sprint ? 'Save' : 'Add',
      onAction: () => {
        const patch = { name: name.value, start: start.value, end: end.value };
        const action = (service, plan) => (sprint ? service.updateSprint(plan, sprint.id, patch) : service.addSprint(plan, patch));
        try {
          action(window.BrightdeskPlannerService, ui.current());
        } catch (error) {
          return error.message;
        }
        ui.change(action);
        return undefined;
      }
    });
    name.select();
  }

  return Object.freeze({
    newPlan,
    readyPlan,
    keepTemplate,
    nameLabels,
    editFields,
    editSprint
  });
})();
