const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
function load(){const m={exports:{}};new Function('module','exports',ts.transpileModule(fs.readFileSync(require.resolve('../lib/auth-navigation.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);return m.exports;}
test('returns only to safe internal routes and preserves service parameters',()=>{const {safeReturnTo}=load();assert.equal(safeReturnTo('/services/form?type=marketing'),'/services/form?type=marketing');for(const path of ['https://evil.test','//evil.test','/\\evil.test','/login?next=/login','/verify-otp','/api/auth','javascript:alert(1)'])assert.equal(safeReturnTo(path),null)});
test('routes tracking to the appropriate customer or department workspace',()=>{const {requestTrackingHref}=load();assert.equal(requestTrackingHref({role:'admin'}),'/services/my-requests');assert.equal(requestTrackingHref({role:'viewer'}),'/wallet?tab=requests');assert.equal(requestTrackingHref({role:'legal',departments:['legal']}),'/internal/legal/requests');assert.equal(requestTrackingHref({role:'employee',departments:['marketing'],departmentPermissions:{marketing:'view'}}),'/internal/marketing/requests')});

test('the provider department opens bidding, independently of admin management', () => {
  const { providerDepartment } = load();
  assert.equal(providerDepartment.href, '/service-providers/opportunities');
  assert.equal(providerDepartment.labelAr, 'إدارة مزودي الخدمات');
});

test('property accounts track their own service purchases in the wallet', () => {
  const {requestTrackingHref} = load();
  for (const role of ['agent','broker','real_estate_office','owner','user','viewer']) {
    assert.equal(requestTrackingHref({role}), '/wallet?tab=requests');
  }
});
