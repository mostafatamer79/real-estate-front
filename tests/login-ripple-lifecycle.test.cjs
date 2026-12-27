const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../components/auth/LoginRippleBackground.tsx'), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;

for (const mode of ['reduced motion', 'hidden document', 'unmount before graphics load']) {
  test(`ripple lifecycle safely handles ${mode}`, async () => {
    const listeners = new Map();
    const query = { matches: mode === 'reduced motion', addEventListener: (type, fn) => listeners.set(type, fn), removeEventListener: type => listeners.delete(type) };
    let effect;
    let graphicsCreated = 0;
    const exports = {};
    vm.runInNewContext(code, {
      exports,
      require(name) {
        if (name === 'react') return { useRef: () => ({ current: {} }), useEffect: fn => { effect = fn; } };
        if (name === 'react/jsx-runtime') return { jsx: () => null };
        if (name.endsWith('.css')) return { canvas: 'canvas' };
        if (name === 'three') return { WebGLRenderer: class { constructor() { graphicsCreated++; throw new Error('WebGL unavailable'); } } };
        throw new Error(name);
      },
      window: { matchMedia: () => query },
      document: { hidden: mode === 'hidden document', addEventListener: (type, fn) => listeners.set(type, fn), removeEventListener: type => listeners.delete(type) },
    });
    exports.default({ src: '/courtyard.png' });
    const cleanup = effect();
    assert.equal(listeners.size, 2);
    cleanup();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(graphicsCreated, 0);
    assert.equal(listeners.size, 0);
  });
}
