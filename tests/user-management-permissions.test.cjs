const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
function load(){const m={exports:{}};new Function('module','exports',ts.transpileModule(fs.readFileSync(require.resolve('../lib/user-management-permissions.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);return m.exports.canManageUsers;}
test('view or explicit none never enables mutations through department membership',()=>{const allowed=load();for(const employees of ['view','none',false])assert.equal(allowed({role:'employee',departments:['employees'],departmentPermissions:{employees}}),false);assert.equal(allowed({role:'admin'}),true);assert.equal(allowed({role:'employee',departmentPermissions:{employees:'manage'}}),true);assert.equal(allowed(null),false)});

test('personal team roles cannot administer the global directory', () => {
  const allowed = load();
  for (const role of ['broker', 'agent', 'owner', 'viewer', 'user', 'legal', 'marketing']) {
    assert.equal(allowed({role, departmentPermissions:{employees:true}}), false);
  }
});
