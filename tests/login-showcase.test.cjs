const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../components/auth/LoginCinematicArt.tsx'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
function runtime(language) {
  let selected = 0;
  const exports = {};
  const jsx = (type, props) => ({ type, props: props || {} });
  vm.runInNewContext(compiled, { exports, require(name) {
    if (name === 'react') return { useState: () => [selected, value => { selected = value; }], useId: () => 'showcase-test' };
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'fragment' };
    if (name === 'next/image') return { __esModule: true, default: 'img' };
    if (name === 'lucide-react') return new Proxy({}, { get: (_, key) => key });
    if (name.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_, key) => key }) };
    throw new Error(name);
  }});
  const render = () => exports.default({ language });
  return { render };
}
function nodes(node) {
  if (!node || typeof node !== 'object') return [];
  const children = [node.props?.children].flat(Infinity);
  return [node, ...children.flatMap(nodes)];
}
function text(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (!node || typeof node !== 'object') return '';
  return [node.props?.children].flat(Infinity).map(text).join(' ');
}
function activePanel(tree) { return nodes(tree).find(n => n.props.role === 'tabpanel' && !n.props.hidden); }
for (const language of ['ar', 'en']) {
  test(`showcase displays property cards and changes real tab panels (${language})`, () => {
    const rt = runtime(language);
    let tree = rt.render();
    let tabs = nodes(tree).filter(n => n.props.role === 'tab');
    assert.equal(tabs.length, 3);
    const panel = activePanel(tree);
    assert.ok(panel, 'must render a property panel instead of the architectural diagram');
    assert.equal(nodes(panel).filter(n => n.type === 'img').length, 3);
    assert.match(text(panel), /1,250,000/);
    assert.match(text(panel), /780,000/);
    assert.match(text(panel), /1,050,000/);
    assert.match(text(panel), language === 'ar' ? /توضيحية/ : /illustrative/i);
    for (let i = 1; i < 3; i++) {
      tabs[i].props.onClick();
      tree = rt.render();
      tabs = nodes(tree).filter(n => n.props.role === 'tab');
      assert.equal(tabs.filter(n => n.props['aria-selected']).length, 1);
      assert.equal(tabs[i].props.tabIndex, 0);
      assert.equal(tabs[i].props['aria-controls'], activePanel(tree).props.id);
      assert.doesNotMatch(text(activePanel(tree)), /1,250,000/);
    }
  });
  test(`showcase keyboard arrows follow text direction and Home/End (${language})`, () => {
    const rt = runtime(language);
    function key(value, expected) {
      let focused;
      const group = nodes(rt.render()).find(n => n.props.role === 'tablist');
      group.props.onKeyDown({ key: value, preventDefault() {}, currentTarget: { querySelector: selector => ({ focus: () => { focused = selector; } }) } });
      const selected = nodes(rt.render()).filter(n => n.props.role === 'tab').findIndex(n => n.props['aria-selected']);
      assert.equal(selected, expected);
      assert.ok(focused);
    }
    key('ArrowRight', language === 'ar' ? 2 : 1);
    key('Home', 0);
    key('End', 2);
    key('ArrowLeft', language === 'ar' ? 0 : 1);
  });
}
