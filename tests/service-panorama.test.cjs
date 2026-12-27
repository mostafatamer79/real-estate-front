const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const path = require('node:path');
const cache = new Map();
function load(file) {
  const filename = path.resolve(__dirname, '../lib', file + '.ts');
  if (cache.has(filename)) return cache.get(filename).exports;
  const compiled = { exports: {} }; cache.set(filename, compiled);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  new Function('require', 'module', 'exports', source)((name) => name.startsWith('./') ? load(name.slice(2)) : require(name), compiled, compiled.exports);
  return compiled.exports;
}

const { SERVICE_CATEGORY_IDS, parseCustomServices } = load('service-catalog');
const { directoryItems } = load('service-directory');
const { sceneLibrary, sceneFor, serviceArtwork } = load('../components/services/panorama-scenes');

test('each default service has unique desktop, mobile and thumbnail images in both languages', () => {
  const settings = { moduleFlags: {}, customServices: [] };
  const seen = new Set();
  for (const id of SERVICE_CATEGORY_IDS) {
    for (const item of directoryItems({ id }, settings, true, false)) {
      const scene = sceneFor(id, item, true);
      assert.equal(scene.id, sceneFor(id, item, false).id);
      for (const url of [scene.src, scene.mobile, scene.thumbnail]) {
        assert.ok(!seen.has(url), 'Duplicate image ' + url);
        assert.ok(fs.existsSync(path.join(__dirname, '../public', url)), 'Missing ' + url);
        seen.add(url);
      }
    }
  }
  assert.equal(seen.size, 31 * 3);
  assert.equal(sceneLibrary.length, 31);
});

test('catalog image selections survive settings parsing and keep canonical form links', () => {
  const customServices = parseCustomServices(JSON.stringify([
    { name: 'دهانات', category: 'construction', displayName: 'طلاء', sceneId: 'finishes', status: 'soon' },
    { name: 'أبواب', category: 'construction', sceneId: 'carpentry', status: 'enabled' },
  ]));
  const items = directoryItems({ id: 'construction' }, { moduleFlags: {}, customServices }, true, false);
  const renamed = items.find(item => item.label === 'طلاء');
  assert.ok(renamed.soon);
  assert.equal(new URL(renamed.href, 'https://example.org').searchParams.get('service'), 'دهانات');
  assert.equal(sceneFor('construction', renamed, true).id, 'finishes');
  assert.equal(sceneFor('construction', items.find(item => item.name === 'أبواب'), true).id, 'carpentry');
});

test('unknown image references fall back to trusted service or category images', () => {
  assert.equal(serviceArtwork('construction', 'سباكة', '../../outside').id, 'plumbing');
  assert.equal(serviceArtwork('construction', 'جديد', 'constructor').id, 'house');
  assert.equal(serviceArtwork('new', 'جديد').id, 'city');
});

test('service choices show labelled icons without loading service photos', () => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const source = fs.readFileSync(require.resolve('../components/services/ServicePanorama.tsx'), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020,
  } });
  const mocks = {
    'next/navigation': { useSearchParams: () => new URLSearchParams({ service: 'نقل وتركيب الأثاث' }) },
    './service-panorama.module.css': { default: {} },
    './ScenePicture': { ScenePicture: ({ scene }) => React.createElement('img', { src: scene.src }) },
    './panorama-scenes': load('../components/services/panorama-scenes'),
    '@/lib/service-directory': load('service-directory'),
  };
  const component = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    name => mocks[name] ?? require(name), component, component.exports,
  );
  const id = 'postPurchase';
  const services = directoryItems({ id }, { moduleFlags: {}, customServices: [] }, true, false);
  const html = renderToStaticMarkup(React.createElement(component.exports.default, {
    categories: [{ id, title: 'خدمات ما بعد الشراء', services }],
    ar: true, admin: false, requestsHref: '/services/my-requests', requestsLabel: 'متابعة طلباتي',
  }));
  assert.equal(html.match(/<img /g)?.length, 1);
  assert.match(html, /<img [^>]*brand\.png/);
  const choices = html.match(/<div [^>]*role="group"[^>]*>(.*?)<\/div>/s)?.[1];
  assert.ok(choices);
  assert.doesNotMatch(choices, /<img/);
  const buttons = choices.match(/<button .*?<\/button>/gs);
  assert.equal(buttons.length, services.length);
  for (const button of buttons) assert.match(button, /<svg .*<span>.+<\/span>/s);
  assert.match(buttons.find(button => button.includes('aria-pressed="true"')), /نقل الأثاث/);
});
