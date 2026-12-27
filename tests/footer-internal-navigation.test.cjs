const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { join } = require("node:path");

const projectRoot = join(__dirname, "..");

test("footer uses the responsive theme, verification QR and published platform links", () => {
  const footer = readFileSync(join(projectRoot, "app/src/components/Footer.tsx"), "utf8");

  const css = readFileSync(join(projectRoot, "app/src/components/footer.module.css"), "utf8");
  assert.match(footer, /className=\{styles\.footer\}/);
  assert.match(css, /\.footer\s*\{[^}]*background:[^}]*color: var\(--foreground\)[^}]*border-top:/);
  for (const path of ["/offers", "/complaints", "/info?tab=usage", "/info?tab=intellectual-property"]) {
    assert.ok(footer.includes('href: "' + path + '"'), path);
  }
  assert.match(footer, /showInfo && policyKeys\.includes\(link\.policy\)/);
  assert.doesNotMatch(footer, /t\("footer\.contact_us"\)/);
  assert.doesNotMatch(footer, /Mobile Contact Strip/);
  assert.match(footer, /className=\{styles\.qrWrap\}/);
  assert.match(footer, /<VerificationQr \/>/);
});

test("internal properties navigation omits the Orders entry", () => {
  const shell = readFileSync(join(projectRoot, "app/internal/shell.tsx"), "utf8");
  const propertiesItems = shell.match(/properties:\s*\[([\s\S]*?)\n\s*\],\n\s*employees:/)?.[1] ?? "";

  assert.doesNotMatch(propertiesItems, /id:\s*"orders"/);
  assert.doesNotMatch(propertiesItems, /إدارة الطلبات/);
});
