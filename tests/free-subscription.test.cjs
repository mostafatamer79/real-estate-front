const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const jsx = require('react/jsx-runtime');

function load(path, dependencies = {}) {
  const source = fs.readFileSync(require.resolve(path), 'utf8');
  const code = ts.transpileModule(source, {compilerOptions:{
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop:true,
  }}).outputText;
  const exports = {};
  const ui = new Proxy({}, {get: (_, key) => key});
  new Function('require', 'exports', code)(key => dependencies[key] || ui, exports);
  return exports;
}

function findButton(node, label) {
  if (!node?.props) return;
  const children = [node.props.children].flat(Infinity);
  if (node.type === 'button' && children.some(child => child === label || child?.props?.children === label)) {
    return node;
  }
  return children.map(child => findButton(child, label)).find(Boolean);
}

for (const department of [false, true]) {
  for (const free of [true, false]) {
    test(`${department ? 'Department' : 'Public'} package form routes ${free ? 'free' : 'paid'} subscription using server result`, async () => {
      const pkg = {id:'p', name:'Plan', isActive:true, isFree:free, monthlyPrice:40, administrations:['admin.dept.offers']};
      const states = department
        ? [[pkg], [], false, false, false, {packageId:'p', subscriptionType:'شهري', startDate:'2026-10-01'}]
        : [null, [pkg], false, [], false, false, 'p', 'شهري'];
      const requests = [], routes = [];
      const page = load(department ? '../components/subscriptions/DepartmentSubscriptionsPage.tsx' : '../app/subscriptions/new/page.tsx', {
        'react/jsx-runtime':jsx,
        react:{useState:initial => [states.length ? states.shift() : initial, () => {}], useCallback:f=>f, useMemo:f=>f(), useEffect:()=>{}},
        'next/navigation':{useRouter:()=>({push:url=>routes.push(url), replace:url=>routes.push(url)})},
        '@/context/LanguageContext':{useLanguage:()=>({language:'ar',t:()=>''})},
        '@/hooks/useSectionGuard':{useSectionGuard:()=>({isOpen:true})},
        '@/lib/package-pricing':load('../lib/package-pricing.ts'),
        'react-hot-toast':{success:()=>{},error:assert.fail},
        '@/lib/api':{subscriptionsApi:{create:async dto => {
          requests.push(JSON.parse(JSON.stringify(dto)));
          return {data:{id:'s',status:free?'نشط':'معلق',amount:free?'0.00':'40.00'}};
        }}},
      }).default;
      const tree = page({deptSlug:'offers'});
      const paidLabel = department ? 'اشترك وانتقل للدفع' : 'متابعة للدفع والتأكيد';
      const button = findButton(tree, free ? 'تفعيل مجاني' : paidLabel);
      assert.ok(button && !button.props.disabled);
      if (free) assert.equal(findButton(tree, paidLabel), undefined);
      await button.props.onClick();
      assert.equal(requests.length, 1);
      assert.equal(requests[0].amount, undefined);
      assert.equal(requests[0].paymentMethod, free ? undefined : 'مدى');
      assert.deepEqual(routes, [free ? '/profile' : '/wallet?subscription=s']);
    });
  }
}
