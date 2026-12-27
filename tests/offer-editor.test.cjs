const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
function load(){const context={exports:{},Number,Object};vm.runInNewContext(ts.transpileModule(fs.readFileSync(require.resolve('../lib/offer-editor.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,context);return context.exports;}
const form={propertyType:'فيلا',area:'250',price:'850000',city:'الرياض',neighborhood:'حي الاختبار',propertyAge:'جديد',direction:'شمال',deedType:'إلكتروني',propertyCondition:'جديد',additionalNotes:'Original note'};
test('create payload keeps core fields numeric and excludes unrelated data',()=>{const {offerEditorPayload}=load();const payload=offerEditorPayload({...form,userId:'injected',mediaFiles:['not-allowed']});assert.equal(payload.area,250);assert.equal(payload.price,850000);assert.equal(payload.city,'الرياض');assert.equal('userId' in payload,false);assert.equal('mediaFiles' in payload,false);});
test('edit sends changed fields only and supports clearing notes',()=>{const {offerEditorPayload}=load();const payload=offerEditorPayload({...form,city:'جدة',additionalNotes:''},form);assert.equal(payload.city,'جدة');assert.equal(payload.additionalNotes,'');assert.equal(Object.keys(payload).length,2);assert.equal(Object.keys(offerEditorPayload(form,form)).length,0);});
test('invalid numeric and missing required fields cannot be submitted',()=>{const {offerEditorPayload}=load();for(const patch of [{area:'0'},{area:'Infinity'},{price:'-1'},{price:'NaN'},{city:'  '}])assert.throws(()=>offerEditorPayload({...form,...patch}));});
test('offer location is optional, saved on create and editable without changing other fields',()=>{const {offerEditorPayload}=load();const located={...form,locationUrl:'24.7136,46.6753'};assert.equal(offerEditorPayload(located).locationUrl,located.locationUrl);assert.equal(offerEditorPayload(form).locationUrl,undefined);const original={...form,locationUrl:'24.7,46.6'};const update=offerEditorPayload({...original,locationUrl:'21.5,39.2'},original);assert.equal(update.locationUrl,'21.5,39.2');assert.equal(Object.keys(update).length,1);assert.equal(offerEditorPayload({...original,locationUrl:''},original).locationUrl,'');});

test('new listings include a deal type and publish explicitly, edits do not republish', () => {
  const { offerEditorPayload } = load();
  assert.equal(offerEditorPayload(form).dealType, 'sale');
  assert.equal(offerEditorPayload({ ...form, dealType: 'rent' }).dealType, 'rent');
  assert.equal(offerEditorPayload(form).status, 'published');
  assert.equal('status' in offerEditorPayload({ ...form, price: '6000' }, form), false);
  assert.throws(() => offerEditorPayload({ ...form, area: '0.5' }));
});

test('publication matches property roles and write grants, including explicit restrictions', () => {
  const { canPublishOffer } = load();
  for (const role of ['owner', 'agent', 'broker', 'real_estate_office', 'admin']) {
    assert.equal(canPublishOffer({ role }), true);
  }
  for (const role of ['user', 'viewer', 'marketing', 'legal', 'employee']) {
    assert.equal(canPublishOffer({ role }), false);
  }
  assert.equal(canPublishOffer({ role: 'employee', departments: ['properties'] }), true);
  assert.equal(canPublishOffer({ role: 'manager', departmentPermissions: { offers: 'manage' } }), true);
  for (const offers of ['view', 'none', false]) {
    assert.equal(canPublishOffer({ role: 'broker', departmentPermissions: { offers } }), false);
  }
  assert.equal(canPublishOffer({ role: 'agent' }, 'finance,orders'), false);
});

test('workspace and admin forms preserve the displayed address without unsupported DTO fields', () => {
  const { offerDescriptionFields } = load();
  const payload = offerDescriptionFields({ ...form, address: '  شارع تجريبي  ' });
  assert.equal('address' in payload, false);
  assert.equal(payload.additionalNotes, 'Original note\nشارع تجريبي');
});

test('photo retry keeps the same newly published listing and opens its detail', async () => {
  const state = [];
  let cursor = 0;
  const elements = [];
  const creates = [], uploads = [], navigation = [];
  const api = {
    create: async body => { creates.push(body); return { data: { id: 'example' } }; },
    uploadMedia: async id => { uploads.push(id); if (uploads.length === 1) throw new Error('offline'); },
  };
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], next => { state[index] = typeof next === 'function' ? next(state[index]) : next; }];
    },
    useRef: value => ({ current: value }), useEffect: () => {},
  };
  function jsx(type, props) { elements.push({ type, ...props }); }
  const dependencies = {
    'react': react, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'next/navigation': { useRouter: () => ({ push: path => navigation.push(path) }) },
    '@/hooks/useAuth': { useAuth: () => ({ user: { role: 'broker' }, token: 'test' }) },
    '@/context/LanguageContext': { useLanguage: () => ({ language: 'ar' }) },
    '@/context/SettingsContext': { useSettings: () => ({ settings: {} }) },
    '@/lib/offer-editor': load(), '@/lib/api': { offersApi: api },
  };
  const context = { exports: {}, require: name => dependencies[name] || { default: {} } };
  const code = fs.readFileSync(require.resolve('../components/offers/OfferEditor.tsx'), 'utf8');
  vm.runInNewContext(ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
  }).outputText, context);
  const render = () => {
    cursor = 0;
    elements.length = 0;
    context.exports.default({});
    return elements.find(element => element.type === 'form');
  };
  render();
  for (const [name, value] of Object.entries({ ...form, dealType: 'rent' })) {
    elements.find(element => element.name === name).onChange({ target: { value } });
  }
  elements.find(element => element.type === 'file').onChange({ target: { files: [{ size: 100 }] } });
  const event = { preventDefault() {} };
  await render().onSubmit(event);
  assert.equal(creates[0].dealType, 'rent');
  assert.equal(creates[0].status, 'published');
  assert.equal(navigation.length, 0);
  await render().onSubmit(event);
  assert.equal(creates.length, 1);
  assert.deepEqual(uploads, ['example', 'example']);
  assert.deepEqual(navigation, ['/offers/example']);
});
