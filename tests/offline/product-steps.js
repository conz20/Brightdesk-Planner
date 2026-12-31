"use strict";

// Brightdesk Planner's own steps for the shared offline acceptance recorder (./network-recorder.js).
// Each step is page code run inside the Planner window, in its own block so that the helpers it
// declares do not clash with the next step's.

module.exports = {
  // Where Planner keeps plans on this device.
  storageKey: "brightdesk-planner-v1",
  // The task search box is there once Planner has drawn its board.
  editorId: "planner-search",
  // Makes a new plan, through the New plan form, to add tasks to. A new plan starts with a To do bucket.
  startNewWork: `{
    document.getElementById('planner-new-name').value = 'Offline acceptance plan';
    document.getElementById('planner-new-plan').requestSubmit();
    await wait(800);
  }`,
  // Adds a task whose title is the words, through the New task form, as a person would.
  typeWords: (words) => `{
    // After a reopen the saved plan is drawn a moment later on slower machines, so wait for its bucket.
    const bucketBy = Date.now() + 20000;
    while (!document.getElementById('planner-task-bucket')?.value && Date.now() < bucketBy) await wait(200);
    if (!document.getElementById('planner-task-bucket')?.value) throw new Error('The plan has no bucket to add a task to.');
    const title = document.getElementById('planner-task-title');
    title.value = ${JSON.stringify(words)};
    title.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('planner-new-task').requestSubmit();
    await wait(400);
    const status = (document.getElementById('planner-status')?.textContent || '').trim();
    const added = [...document.querySelectorAll('.planner-task-card')].some(card => (card.textContent || '').includes(${JSON.stringify(words)}));
    if (!added) throw new Error('The task was not added' + (status ? ': ' + status : '.'));
  }`,
  // Searches the plan and returns how many task cards on show contain the words.
  search: (word) => `
    const search = document.getElementById('planner-search');
    search.value = ${JSON.stringify(word)};
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(800);
    return [...document.querySelectorAll('.planner-task-card')].filter(card => (card.textContent || '').includes(${JSON.stringify(word)})).length;`,
};
