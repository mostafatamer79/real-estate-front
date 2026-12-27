const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

// Run SignIn's mount effects in successive visits sharing the same tab.
function createTab() {
  const session = new Map();
  const window = {
    location: { search: '' },
    matchMedia: () => ({ matches: true, addEventListener() {} }),
  };
  const document = { body: { style: {}, setAttribute() {} }, addEventListener() {} };
  const storage = {
    setItem: (key, value) => session.set(key, value),
    removeItem: key => session.delete(key),
    getItem: key => session.get(key) ?? null,
  };
  const dependencies = {
    './sign-in.module.css': { default: {} },
    react: {
      useEffect: effect => effect(),
      useRef: current => ({ current }),
      useState: value => [value, () => {}],
    },
    'next/navigation': { useRouter: () => ({}) },
    '@/context/LanguageContext': { useLanguage: () => ({ language: 'ar', t: key => key }) },
    '@/context/SettingsContext': { useSettings: () => ({ settings: { loginConfig: {}, uiFlags: {} } }) },
  };
  function compile(path) {
    const source = fs.readFileSync(require.resolve(path), 'utf8');
    const { outputText } = ts.transpileModule(source, { compilerOptions: {
      module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020,
    } });
    const exports = {};
    const load = name => dependencies[name] ?? (/^(@\/|\.\/)/.test(name) ? {} : require(name));
    new Function('exports', 'require', 'window', 'document', 'sessionStorage', 'localStorage', outputText)(
      exports, load, window, document, storage, { getItem: () => null },
    );
    return exports;
  }
  dependencies['@/lib/auth-navigation'] = compile('../lib/auth-navigation.ts');
  const SignIn = compile('../components/auth/SignIn.tsx').default;
  return search => {
    window.location.search = search;
    SignIn({});
    return storage.getItem('authReturnTo');
  };
}

for (const destination of ['/share-opinion', '/']) {
  test('new login clears abandoned destination ' + destination, () => {
    const visit = createTab();
    assert.equal(visit('?next=' + encodeURIComponent(destination)), destination);
    assert.equal(visit(''), null);
  });
}

test('current service link takes precedence and unsafe destinations clear stale state', () => {
  const visit = createTab();
  visit('?next=/share-opinion');
  assert.equal(visit('?next=%2Fservices%3Ftype%3Dlegal'), '/services?type=legal');
  assert.equal(visit('?next=//example.org'), null);
});
