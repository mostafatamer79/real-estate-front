const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const source = file => readFileSync(require.resolve('../' + file), 'utf8');

test('request tracking lives in departments and retains role-aware destinations', () => {
  assert.doesNotMatch(source('app/src/components/Header.tsx'), /header\.myRequests|requestTrackingHref/);
  for (const file of ['app/department-hub/page.tsx', 'components/properties/BuildingManagementWorkspace.tsx']) {
    assert.match(source(file), /requestTrackingHref\(user\)/);
  }
});

test('feedback is public, opt-in and starts without account values', () => {
  assert.match(source('app/src/components/PageWrapper.tsx'), /publicRoutes = \[.*'\/share-opinion'/);
  assert.match(source('components/BusinessVerificationFooter.tsx'), /href: "\/share-opinion"/);
  assert.doesNotMatch(source('app/share-opinion/page.tsx'), /useAuth|localStorage/);
  assert.doesNotMatch(source('app/page.tsx'), /share-opinion/);
});
