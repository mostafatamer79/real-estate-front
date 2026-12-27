const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

function load(file, imports = {}) {
  const source = fs.readFileSync(__dirname + "/../" + file, "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const result = {};
  new Function("require", "exports", outputText)(id => imports[id] ?? require(id), result);
  return result;
}
const defaults = load("lib/default-info-content.ts");
const { IP_KEY } = defaults;
const imports = { "@/lib/default-info-content": defaults };
const { PolicyDocument } = load("components/PolicyDocument.tsx", imports);
const tabs = ["contact", "terms_short", "usage", "privacy", IP_KEY, "terms"].map(key => ({ key, id: key }));
const blocks = tabs.map(({ key }) => ({
  id: key, tabId: key, labelAr: "عنوان", labelEn: "Title", textAr: "body-" + key, textEn: "english-" + key,
  sortOrder: 1, updatedAt: "2026-11-01",
}));

test("legacy privacy, usage and summary links open the agreements tab", () => {
  const { resolveInfoTab } = load("lib/redesign-chat11-content.ts");
  const { isPrivacyLink, policyTabs } = load("lib/policy-content.ts", imports);
  const available = policyTabs(tabs, blocks, true);
  for (const key of ["privacy", "usage", "terms_short", "terms"]) {
    assert.equal(resolveInfoTab(key, available), "terms");
  }
  assert.equal(resolveInfoTab(IP_KEY, available), IP_KEY);
  assert.equal(isPrivacyLink("privacy"), true);
  assert.equal(isPrivacyLink("usage"), true);
  assert.equal(isPrivacyLink("terms_short"), false);
});

test("public tabs contain only terms, combined privacy/use and standalone IP", () => {
  const { policyTabs } = load("lib/policy-content.ts", imports);
  const result = policyTabs(tabs, blocks, true);
  assert.deepEqual(result.map(t => t.title), ["الاتفاقيات والسياسات", "سياسة الملكية الفكرية"]);
  assert.deepEqual(result[0].sections.map(s => s.title), ["الشروط والأحكام", "سياسة الخصوصية والاستخدام"]);
  assert.deepEqual(result[0].sections[1].blocks.map(b => b.id), ["usage", "privacy"]);
  const html = renderToStaticMarkup(React.createElement(PolicyDocument, { ar: true, tab: result[0] }));
  assert.match(html, /body-privacy/);
  assert.match(html, /body-usage/);
  assert.doesNotMatch(html, /body-intellectual-property|body-terms_short|body-contact|ملخص|التفاصيل/);
  const ip = policyTabs(tabs, blocks, false)[1];
  const ipHtml = renderToStaticMarkup(React.createElement(PolicyDocument, { ar: false, tab: ip }));
  assert.match(ipHtml, /english-intellectual-property/);
  assert.doesNotMatch(ipHtml, /english-terms/);
});

test("empty and unpublished groups are omitted without a default copy", () => {
  const { policyTabs } = load("lib/policy-content.ts", imports);
  assert.deepEqual(policyTabs(tabs, [], true), []);
  assert.deepEqual(policyTabs(tabs.map(t => ({ ...t, isVisible: false })), blocks, true), []);
  const remaining = policyTabs(tabs, blocks.filter(b => b.id === "privacy"), true);
  assert.equal(remaining.length, 1);
  assert.deepEqual(remaining[0].sections.map(s => s.key), ["usage"]);
});

test("the administrator can reach policy controls even when legal services and disputes are hidden", () => {
  const menu = fs.readFileSync(__dirname + "/../app/admin/layout.tsx", "utf8");
  assert.match(menu, /href: '\/admin\/info-content'.*الاتفاقيات والسياسات/);
  assert.doesNotMatch(menu, /['"]\/admin\/info-content['"]\s*:\s*['"](?:legal|disputes)['"]/);
});
