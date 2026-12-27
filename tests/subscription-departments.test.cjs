const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

function helpers() {
  const exports = {};
  const src = fs.readFileSync(require.resolve('../lib/subscription-departments.ts'), 'utf8');
  new Function('exports', ts.transpileModule(src, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);
  return exports;
}

test('mixed packages show only eligible departments and keep the original price', () => {
  const { eligiblePackages, newAccountDepartments } = helpers();
  const packages = [
    {id:'mixed', monthlyPrice:45, administrations:['admin.dept.marketing','orders','financial','admin.dept.hr']},
    {id:'legal', administrations:['admin.dept.legal']},
  ];
  for (const role of ['agent','broker','owner']) {
    assert.deepEqual(eligiblePackages(packages,newAccountDepartments(role,[])), [
      {id:'mixed',monthlyPrice:45,administrations:['admin.dept.orders','admin.dept.finance','admin.dept.hr']},
    ]);
  }
  assert.deepEqual(eligiblePackages(packages,['legal']),[packages[1]]);
  assert.equal(packages[0].administrations.length,4);
});

test('an employee account gets the assigned departments and personal team only', () => {
  const { newAccountDepartments } = helpers();
  assert.deepEqual(newAccountDepartments('employee',['legal']),['legal','employees']);
  assert.deepEqual(newAccountDepartments('marketing',['legal']),['marketing','employees']);
  assert.deepEqual(newAccountDepartments('viewer',['marketing']),['employees']);
});
