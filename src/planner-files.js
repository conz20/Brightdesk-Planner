// Files that are attached to tasks. They stay on this computer, next to the plans.
window.BrightdeskPlannerFiles = (() => {
  'use strict';

  const STORE = 'files';
  let opening = null;

  function open() {
    opening ||= new Promise((resolve, reject) => {
      const request = indexedDB.open('brightdesk-planner-files', 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        opening = null;
        reject(request.error);
      };
    });
    return opening;
  }
  async function work(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const step = db.transaction(STORE, mode);
      const request = action(step.objectStore(STORE));
      step.oncomplete = () => resolve(request.result);
      step.onerror = step.onabort = () => reject(step.error || new Error('The file could not be kept on this device.'));
    });
  }

  async function keep(file) {
    const id = crypto.randomUUID();
    await work('readwrite', store => store.put(file, id));
    return { id, name: file.name, size: file.size, type: file.type };
  }
  const read = id => work('readonly', store => store.get(id));
  // Lets go of files that no task uses any more. It runs when the program opens, so Undo can still bring them back until then.
  async function tidy(used) {
    const wanted = new Set(used);
    const ids = await work('readonly', store => store.getAllKeys());
    for (const id of ids) if (!wanted.has(id)) await work('readwrite', store => store.delete(id));
  }
  async function save({ id, name }) {
    const file = await read(id);
    if (!file) throw new Error(`${name} is no longer on this device.`);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }

  return Object.freeze({ keep, read, tidy, save });
})();
