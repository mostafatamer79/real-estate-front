const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
function load(){const context={exports:{},Error};vm.runInNewContext(ts.transpileModule(fs.readFileSync(require.resolve('../lib/profile-onboarding.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,context);return context.exports;}
const form={firstName:'Local',lastName:'User',role:'user',licenseNumber:'',roleOtherDescription:'',address:'Test address',city:'الرياض',country:'السعودية'};
test('professional choice becomes an application while current role stays authoritative',()=>{const {profileCompletionPlan}=load();const plan=profileCompletionPlan('user',{...form,role:'broker',licenseNumber:' 123456 '});assert.equal(plan.profile.role,'user');assert.equal(plan.application.requestedRole,'broker');assert.equal(plan.application.falLicenseNumber,'123456');assert.equal('agentVerificationStatus' in plan.profile,false);assert.equal('requestedRole' in plan.profile,false);assert.equal(plan.profile.city,'الرياض');});
test('existing professional roles save license evidence without claiming approval',()=>{const {profileCompletionPlan}=load();for(const role of ['broker','agent','real_estate_office']){const plan=profileCompletionPlan(role,{...form,role,licenseNumber:'555'});assert.equal(plan.profile.agentLicenseNumber,'555');assert.equal(plan.profile.role,role);assert.equal(plan.application,undefined);assert.equal('isVerified' in plan.profile,false);}});
test('unsupported professional self-switch is explained before making a request',()=>{const {profileCompletionPlan}=load();for(const role of ['lawyer','notary','engineering_office','admin'])assert.throws(()=>profileCompletionPlan('user',{...form,role,licenseNumber:'555'}),e=>e.code==='role_requires_contact');});
test('name/license validation and ordinary role change preserve backend-supported fields',()=>{const {profileCompletionPlan}=load();assert.throws(()=>profileCompletionPlan('user',{...form,firstName:' '}),e=>e.code==='names_required');assert.throws(()=>profileCompletionPlan('user',{...form,role:'broker'}),e=>e.code==='license_required');const plan=profileCompletionPlan('user',{...form,role:'owner',isVerified:true,departments:['finance']});assert.equal(plan.profile.role,'owner');assert.equal(plan.application,undefined);assert.equal('isVerified' in plan.profile,false);assert.equal('departments' in plan.profile,false);});
test('profile editing accepts a first name without requiring a last name',()=>{const {profileUpdatePlan}=load();const plan=profileUpdatePlan('user',{firstName:'Local',role:'user',lastName:'',city:'جدة'});assert.equal(plan.profile.lastName,'');assert.equal(plan.profile.city,'جدة');assert.equal(plan.application,undefined);assert.throws(()=>profileUpdatePlan('user',{firstName:' ',role:'user'}),e=>e.code==='names_required');});
test('profile role applications preserve edited basic details and the active role',()=>{const {profileUpdatePlan}=load();const plan=profileUpdatePlan('owner',{firstName:'Edited',lastName:'',role:'broker',falLicenseNumber:' 123 ',agentVerificationStatus:'verified',isVerified:true,falLicenseExpiry:'',licenseIssueDate:''});assert.equal(plan.profile.firstName,'Edited');assert.equal(plan.profile.role,'owner');assert.equal(plan.application.requestedRole,'broker');assert.equal(plan.application.falLicenseNumber,'123');assert.equal('agentVerificationStatus' in plan.profile,false);assert.equal('isVerified' in plan.profile,false);assert.equal('falLicenseExpiry' in plan.profile,false);assert.equal('licenseIssueDate' in plan.profile,false);});
test('profile role changes match the controller boundary for professional roles',()=>{const {profileUpdatePlan}=load();assert.throws(()=>profileUpdatePlan('user',{firstName:'Local',role:'lawyer',lawLicenseNumber:'555'}),e=>e.code==='role_requires_contact');assert.throws(()=>profileUpdatePlan('user',{firstName:'Local',role:'broker',falLicenseNumber:' '}),e=>e.code==='license_required');assert.equal(profileUpdatePlan('lawyer',{firstName:'Local',role:'lawyer',lawLicenseNumber:'555'}).profile.lawLicenseNumber,'555');});

test('company applications keep the broker role under review and require a commercial registration', () => {
  const {profileCompletionPlan,profileUpdatePlan}=load();
  for (const plan of [profileCompletionPlan, profileUpdatePlan]) {
    const input={...form,role:'broker',brokerType:'office',licenseNumber:'123',falLicenseNumber:'123'};
    assert.throws(()=>plan('viewer',{...input,commercialRegistrationNumber:'  '}), e=>e.code==='registration_required');
    const result=plan('viewer',{...input,commercialRegistrationNumber:' 456 '});
    assert.equal(result.profile.role,'viewer');
    assert.equal(result.profile.brokerType,'office');
    assert.equal(result.profile.commercialRegistrationNumber,'456');
    assert.equal(result.application.requestedRole,'broker');
  }
});

test('agent applications never carry stale office evidence and ordinary edits omit hidden license fields', () => {
  const {profileUpdatePlan}=load();
  const input={firstName:'Person',role:'agent',brokerType:'office',commercialRegistrationNumber:'456',falLicenseNumber:'123'};
  const result=profileUpdatePlan('viewer',input);
  assert.equal(result.application.requestedRole,'agent');
  assert.equal(result.profile.brokerType,'individual');
  assert.equal('commercialRegistrationNumber' in result.profile,false);
  const basic=profileUpdatePlan('viewer',{...input,role:'viewer'});
  for (const key of ['brokerType','falLicenseNumber','commercialRegistrationNumber']) assert.equal(key in basic.profile,false);
});

test('continuing to a provider application saves basic details without modifying professional evidence or applying for a role', () => {
  const {profileCompletionPlan,profileUpdatePlan}=load();
  for (const plan of [profileCompletionPlan,profileUpdatePlan]) {
    const result=plan('broker',{...form,role:'agent',licenseNumber:'999',falLicenseNumber:'999'},'legal');
    assert.equal(result.profile.firstName,'Local');
    assert.equal(result.profile.role,'broker');
    assert.equal('falLicenseNumber' in result.profile,false);
    assert.equal(result.application,undefined);
    assert.equal(result.continueTo,'/service-providers?destination=legal');
  }
});
