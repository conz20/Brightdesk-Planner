// What to photograph for the New page of Brightdesk Planner.
'use strict';

module.exports = {
  // The empty file asks for a name first: give the usual one and press Create, like a person would.
  blank: `(async () => {
    await new Promise(done => setTimeout(done, 400));
    const field = document.activeElement;
    if (field && field.matches('input[type="text"], input:not([type])') && !field.value.trim()) {
      field.value = 'New plan';
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const go = [...document.querySelectorAll('button')].filter(b => b.checkVisibility()).reverse().find(b => /^Create( page| list| plan| form)?$/.test(b.textContent.trim()));
    if (go) go.click();
    return 1;
  })()`,
  items: require('../src/planner-templates').items,
  themes: ['light', 'dark'],
  theme: () => "localStorage.setItem('brightdesk-window-theme', 'system'); 1",
  width: 1440,
  height: 1000,
  size: 1000,
  shots: number => (number > 1 ? null : { x: 238, y: 84, width: 1200, height: 675 })
};
