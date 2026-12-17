'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.BRIGHTDESK_APP_ID = 'planner';
delete require.cache[require.resolve('../electron-builder.app.config.js')];
const buildConfig = require('../electron-builder.app.config.js');

test('Linux packages use the canonical Brightdesk desktop-entry identity', () => {
  assert.equal(buildConfig.appId, 'org.brightdesk.planner');
  assert.equal(buildConfig.extraMetadata.desktopName, 'org.brightdesk.planner.desktop');
  assert.equal(buildConfig.linux.syncDesktopName, true);
  assert.deepEqual(buildConfig.linux.target, ['AppImage', 'deb']);
});
