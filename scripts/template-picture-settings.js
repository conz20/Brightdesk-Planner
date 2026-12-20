// What to photograph for the New page of Brightdesk Planner.
'use strict';

module.exports = {
  items: require('../src/planner-templates').items,
  themes: ['light', 'dark'],
  theme: () => "localStorage.setItem('brightdesk-window-theme', 'system'); 1",
  width: 1440,
  height: 1000,
  size: 1000,
  shots: number => (number > 1 ? null : { x: 238, y: 84, width: 1200, height: 675 })
};
