const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const path = require('node:path');
const cache = new Map();
function load(file) {
  const filename = path.resolve(__dirname, '../lib', file + '.ts');
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = { exports: {} }; cache.set(filename, module);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  new Function('require', 'module', 'exports', source)((name) => name.startsWith('./') ? load(name.slice(2)) : require(name), module, module.exports);
  return module.exports;
}
const { serviceTree, requestMatchesService, serviceGrant } = load('service-navigation');
const { getServiceDisplayName } = load('service-catalog');
test('missing categories stay visible in all services and do not crash category filtering', () => {
  for (const category of [null, undefined, '']) {
    const request = { category, serviceType: 'legacy request' };
    assert.equal(requestMatchesService(request, {}), true);
    assert.equal(requestMatchesService(request, { category: 'postPurchase' }), false);
    assert.equal(requestMatchesService(request, { category: 'legal', branch: 'legal_contracts' }), false);
  }
  assert.equal(requestMatchesService({ category: 'legal_contracts', serviceType: 'عقد' }, { category: 'legal' }), true);
});
test('tree preserves order, includes custom categories, and removes deleted services', () => {
  const custom = [
    { id: 'rename', category: 'marketing', name: 'تصوير فوتوغرافي للعقار', displayName: 'تصوير احترافي', status: 'enabled' },
    { id: 'delete', category: 'marketing', name: 'أخرى', deleted: true, status: 'disabled' },
  ];
  const tree = serviceTree(custom, [{id:'consulting', title:'استشارات', status:'enabled'}, {id:'hidden', title:'مخفي', status:'disabled'}]);
  assert.deepEqual(tree.map(c => c.id), ['postPurchase','legal','construction','marketing','other','consulting']);
  assert.deepEqual(tree[1].children.map(c => c.id), ['legal_disputes','legal_contracts','legal_documentation','legal_other']);
  assert.ok(!tree[3].children[0].services.includes('أخرى'));
  assert.equal(getServiceDisplayName('marketing', 'تصوير فوتوغرافي للعقار', custom), 'تصوير احترافي');
  assert.ok(tree[3].children[0].services.includes('تصوير فوتوغرافي للعقار'));
});
test('selection filters roots, metadata branches and exact services using historical names', () => {
  const request = { category:'legal', serviceType:'عقد بيع', metadata:{contractDetails:{}} };
  assert.ok(requestMatchesService(request, {}));
  assert.ok(requestMatchesService(request, {category:'legal'}));
  assert.ok(requestMatchesService(request, {category:'legal',branch:'legal_contracts'}));
  assert.ok(!requestMatchesService(request, {category:'legal',branch:'legal_documentation'}));
  assert.ok(!requestMatchesService(request, {category:'marketing'}));
  assert.ok(!requestMatchesService(request, {service:'عقد إيجار'}));
  assert.ok(requestMatchesService(request, {service:'عقد بيع'}));
});
test('root grants cover children; leaf grants never cover siblings or other roots', () => {
  assert.equal(serviceGrant(['legal'],'legal_documentation'), 'approved');
  assert.equal(serviceGrant(['legal_contracts'],'legal'), 'partial');
  assert.equal(serviceGrant(['legal_contracts'],'legal_documentation'), 'unapproved');
  assert.equal(serviceGrant(['legal'],'marketing'), 'unapproved');
});
test('legal branch rename and deletion propagate through the complete tree', () => {
  const tree = serviceTree([
    {id:'rename-branch',category:'legal',name:'العقود',displayName:'صياغة ومراجعة العقود',status:'enabled'},
    {id:'delete-branch',category:'legal',name:'التوثيق',deleted:true,status:'disabled'},
  ]);
  assert.equal(tree[1].children.find(branch => branch.id === 'legal_contracts').title, 'صياغة ومراجعة العقود');
  assert.ok(!tree[1].children.some(branch => branch.id === 'legal_documentation'));
});

test('provider marketplace categories exclude the legal and marketing departments', () => {
  const { generalServiceTree } = load('service-navigation');
  assert.deepEqual(generalServiceTree().map(item => item.id), ['postPurchase', 'construction', 'other']);
});

const { directoryItems, searchText } = load('service-directory');
test('panorama and card view share all 31 form destinations and legal branches', () => {
  const settings = { customServices: [], moduleFlags: {} };
  const categories = ['postPurchase', 'legal', 'construction', 'marketing', 'other'];
  const items = categories.flatMap(id => directoryItems({id}, settings, true, false));
  assert.equal(new Set(items.map(item => item.href)).size, 31);
  for (const item of items) {
    const url = new URL(item.href, 'https://example.org');
    assert.equal(url.pathname, '/services/form');
    if (url.searchParams.get('type') === 'legal') {
      assert.ok(['contracts', 'documentation', 'disputes', 'other'].includes(url.searchParams.get('category')));
    } else assert.equal(url.searchParams.get('service'), item.name);
  }
});

test('panorama respects admin changes, disabled services and preview permissions', () => {
  const settings = { customServices: [
    {category:'custom', name:'أعمال & تصميم', displayName:'خدمة تصميم', description:'وصف الخدمة', status:'enabled'},
    {category:'custom', name:'قريب',status:'soon'},
    {category:'custom', name:'مخفي',status:'disabled'},
    {category:'custom', name:'محذوف',deleted:true},
  ], moduleFlags: {legal_disputes:'disabled',legal_contracts:'soon'} };
  const items = directoryItems({id:'custom'},settings,true,false);
  assert.equal(items.length,2);
  assert.equal(items[0].label,'خدمة تصميم');
  assert.equal(items[0].description,'وصف الخدمة');
  assert.equal(new URL(items[0].href,'https://example.org').searchParams.get('service'),'أعمال & تصميم');
  assert.ok(items[1].soon && !items[1].href.includes('preview=1'));
  assert.ok(directoryItems({id:'custom'},settings,true,true)[1].href.includes('preview=1'));
  assert.equal(directoryItems({id:'custom',status:'disabled'},settings,true,true).length,0);
  const legal = directoryItems({id:'legal'},settings,false,true);
  assert.equal(legal.length,3);
  assert.ok(legal[0].soon && legal[0].href.includes('category=contracts&preview=1'));
  assert.equal(searchText('إِضَاءَة'), searchText('اضاءه'));
});
