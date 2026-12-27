const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const cache = new Map();
function loadTsModule(relativePath) {
  const fullPath = path.resolve(__dirname, relativePath);
  if (cache.has(fullPath)) return cache.get(fullPath).exports;
  const source = fs.readFileSync(fullPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const mod = { exports: {} };
  cache.set(fullPath, mod);
  const customRequire = (id) => {
    if (id.startsWith("@/lib/")) {
      return loadTsModule(`../lib/${id.slice(6)}.ts`);
    }
    if (id.startsWith("./")) {
      const dir = path.dirname(fullPath);
      const target = path.resolve(dir, `${id.slice(2)}.ts`);
      if (fs.existsSync(target)) {
        return loadTsModule(path.relative(__dirname, target));
      }
    }
    return require(id);
  };
  new Function("require", "module", "exports", transpiled)(
    customRequire,
    mod,
    mod.exports,
  );
  return mod.exports;
}

const {
  calculateOfferEarningsBreakdown,
  validateOfferNote,
  validateOfferSubmission,
  resolveEffectiveActivationState,
  resolveEffectiveDestination,
  hasDepartmentProviderAccess,
  isOpportunityActionable,
  resolveHubProviderTargets,
} = loadTsModule("../lib/redesign-chat02-provider-helpers.ts");

const {
  generalServiceTree,
  isDepartmentServiceCategory,
  normalizeServiceGrants,
  toggleServiceGrant,
  filterGeneralServiceGrants,
} = loadTsModule("../lib/service-navigation.ts");

test("earnings breakdown defaults to 0% and keeps explicit 0 without falling back", () => {
  const zeroDefault = calculateOfferEarningsBreakdown(1000, {});
  assert.deepEqual(zeroDefault, {
    mode: "percentage",
    totalCents: 100000,
    totalSar: 1000,
    commissionPercent: 0,
    platformFeeCents: 0,
    platformFeeSar: 0,
    netEarningsCents: 100000,
    netEarningsSar: 1000,
  });

  // Explicit 0% override must NOT fall back to globalDefaultCommissionPercent (15%)
  const explicitZero = calculateOfferEarningsBreakdown(
    1000,
    { agreementType: "percentage", agreementValue: 0, effectiveCommissionPercent: 0 },
    15,
  );
  assert.equal(explicitZero.commissionPercent, 0);
  assert.equal(explicitZero.platformFeeSar, 0);
  assert.equal(explicitZero.netEarningsSar, 1000);
});

test("earnings breakdown rounds accurately in SAR cents and preserves legacy fixed agreements", () => {
  // 100.05 SAR at 10% => 10005 cents * 10 / 100 = 1000.5 => 1001 cents (10.01 SAR), net = 90.04 SAR
  const rounded = calculateOfferEarningsBreakdown(100.05, {
    agreementType: "percentage",
    agreementValue: 10,
    effectiveCommissionPercent: 10,
  });
  assert.equal(rounded.totalCents, 10005);
  assert.equal(rounded.platformFeeCents, 1001);
  assert.equal(rounded.platformFeeSar, 10.01);
  assert.equal(rounded.netEarningsCents, 9004);
  assert.equal(rounded.netEarningsSar, 90.04);
  assert.equal(rounded.platformFeeCents + rounded.netEarningsCents, rounded.totalCents);

  // 33.33 SAR at 15% => 3333 * 15 / 100 = 499.95 => 500 cents (5.00 SAR), net = 28.33 SAR
  const pct15 = calculateOfferEarningsBreakdown(33.33, {
    effectiveCommissionPercent: 15,
  });
  assert.equal(pct15.platformFeeSar, 5);
  assert.equal(pct15.netEarningsSar, 28.33);

  // Legacy fixed agreement (null effectiveCommissionPercent)
  const legacyFixed = calculateOfferEarningsBreakdown(250, {
    agreementType: "fixed",
    agreementValue: 25,
    effectiveCommissionPercent: null,
  });
  assert.equal(legacyFixed.mode, "fixed");
  assert.equal(legacyFixed.commissionPercent, null);
  assert.equal(legacyFixed.platformFeeSar, 25);
  assert.equal(legacyFixed.netEarningsSar, 225);

  // Explicit 0 fixed fee
  const zeroFixed = calculateOfferEarningsBreakdown(250, {
    agreementType: "fixed",
    agreementValue: 0,
    effectiveCommissionPercent: null,
  });
  assert.equal(zeroFixed.platformFeeSar, 0);
  assert.equal(zeroFixed.netEarningsSar, 250);

  // Invalid inputs return null
  assert.equal(calculateOfferEarningsBreakdown(0, {}), null);
  assert.equal(calculateOfferEarningsBreakdown(-10, {}), null);
  assert.equal(calculateOfferEarningsBreakdown(NaN, {}), null);
});

test("offer note validation enforces 10..2000 trimmed characters", () => {
  assert.deepEqual(validateOfferNote(""), { valid: false, errorKey: "note_too_short" });
  assert.deepEqual(validateOfferNote("   short   "), { valid: false, errorKey: "note_too_short" });
  assert.deepEqual(validateOfferNote("Valid work description"), { valid: true });
  assert.deepEqual(validateOfferNote("x".repeat(2001)), {
    valid: false,
    errorKey: "note_too_long",
  });

  const profile = { minOffer: 50, deliveryModes: ["online"] };
  const opp = { availableDeliveryModes: ["online"] };
  assert.deepEqual(validateOfferSubmission(100, "online", profile, opp, "too short"), {
    valid: false,
    errorKey: "note_too_short",
  });
  assert.deepEqual(
    validateOfferSubmission(100, "online", profile, opp, "Complete site survey and report"),
    { valid: true },
  );
});

test("generalServiceTree excludes legal and marketing while preserving canonical services", () => {
  const tree = generalServiceTree();
  const ids = tree.map((c) => c.id);
  assert.ok(ids.includes("postPurchase"));
  assert.ok(ids.includes("construction"));
  assert.ok(ids.includes("other"));
  assert.ok(!ids.includes("legal"));
  assert.ok(!ids.includes("marketing"));

  assert.equal(isDepartmentServiceCategory("legal"), true);
  assert.equal(isDepartmentServiceCategory("legal_contracts"), true);
  assert.equal(isDepartmentServiceCategory("marketing"), true);
  assert.equal(isDepartmentServiceCategory("postPurchase"), false);

  const toggled = toggleServiceGrant([], { category: "postPurchase", service: "الغاز" });
  assert.deepEqual(toggled, [{ category: "postPurchase", service: "الغاز" }]);
  assert.deepEqual(
    toggleServiceGrant(toggled, { category: "postPurchase", service: "الغاز" }),
    [],
  );

  const filtered = filterGeneralServiceGrants(
    normalizeServiceGrants([
      { category: "postPurchase", service: "الغاز" },
      { category: "postPurchase", service: "الغاز" },
      { category: "legal", service: "العقود" },
      { category: "marketing", service: "تصوير فوتوغرافي للعقار" },
    ]),
  );
  assert.deepEqual(filtered, [{ category: "postPurchase", service: "الغاز" }]);
});

test("activationState and opportunity actionability respect payment, identity, and canOffer", () => {
  assert.equal(
    resolveEffectiveActivationState({
      status: "approved",
      activationState: "payment_required",
    }),
    "payment_required",
  );
  assert.equal(
    resolveEffectiveActivationState({
      status: "approved",
      activationFee: 500,
    }),
    "payment_required",
  );
  assert.equal(
    resolveEffectiveActivationState({
      status: "approved",
      activationFee: 500,
      activationPaidAt: "2026-12-03T00:00:00Z",
    }),
    "active",
  );
  assert.equal(
    resolveEffectiveActivationState({ status: "approved" }),
    "active",
  );

  const opp = { ownOffer: null, availableDeliveryModes: ["online"], canOffer: true };
  const blockedOpp = { ownOffer: null, availableDeliveryModes: ["online"], canOffer: false };
  assert.equal(
    isOpportunityActionable({
      item: opp,
      profile: { status: "approved", activationState: "payment_required" },
      licenseBlocked: false,
      isPageLoading: false,
      isBusy: false,
    }),
    false,
  );
  assert.equal(
    isOpportunityActionable({
      item: blockedOpp,
      profile: { status: "approved", activationState: "active" },
      licenseBlocked: false,
      isPageLoading: false,
      isBusy: false,
    }),
    false,
  );
  assert.equal(
    isOpportunityActionable({
      item: opp,
      profile: { status: "approved", activationState: "active" },
      licenseBlocked: false,
      isPageLoading: false,
      isBusy: false,
    }),
    true,
  );
});

test("department destination, notary fallback, and hub navigation targets isolate external providers", () => {
  assert.equal(resolveEffectiveDestination({ kind: "notary" }), "legal");
  assert.equal(
    resolveEffectiveDestination({ kind: "general", destination: "marketing" }),
    "marketing",
  );
  assert.equal(
    resolveEffectiveDestination({ kind: "general", categories: ["legal_contracts"] }),
    "legal",
  );

  assert.equal(
    hasDepartmentProviderAccess({ kind: "notary" }, "legal"),
    true,
  );
  assert.equal(
    hasDepartmentProviderAccess({ kind: "notary" }, "marketing"),
    false,
  );
  assert.equal(
    hasDepartmentProviderAccess({ kind: "general", destination: "marketing" }, "marketing"),
    true,
  );

  // External marketing provider in hub gets /marketing/providers, NOT /internal/marketing
  const marketingUser = { role: "user", departments: [] };
  const marketingTargets = resolveHubProviderTargets(marketingUser, {
    status: "approved",
    activationState: "active",
    kind: "general",
    destination: "marketing",
  });
  assert.ok(marketingTargets.some((t) => t.href === "/marketing/providers"));
  assert.ok(!marketingTargets.some((t) => t.href.startsWith("/internal/")));

  // Legacy notary in hub gets /services/legal/providers
  const notaryTargets = resolveHubProviderTargets(marketingUser, {
    status: "approved",
    kind: "notary",
  });
  assert.ok(notaryTargets.some((t) => t.href === "/services/legal/providers"));
});

test("Arabic grant labels resolve canonical category IDs without exposing internal slugs", () => {
  const { getBilingualCategoryLabel } = loadTsModule("../lib/service-catalog.ts");
  assert.equal(getBilingualCategoryLabel("construction", "construction", true), "خدمات البناء والمقاولات");
  assert.equal(getBilingualCategoryLabel("construction", "قسم مخصص", true), "قسم مخصص");
});

test("only active providers see their approved workspace, and admins retain oversight", () => {
  const { canOpenProviderOpportunities } = loadTsModule("../lib/redesign-chat02-provider-helpers.ts");
  const agent = { role: "agent", departments: ["marketing", "legal"] };
  const general = { status: "approved", destination: "services", kind: "general" };
  assert.equal(canOpenProviderOpportunities(agent, null), false);
  assert.equal(canOpenProviderOpportunities(agent, general), true);
  assert.equal(canOpenProviderOpportunities({role: "admin"}, null), true);
  for (const destination of ["marketing", "legal"]) {
    const specialist = { ...general, destination };
    assert.equal(canOpenProviderOpportunities(agent, specialist), false);
    assert.deepEqual(resolveHubProviderTargets(agent, specialist).map(t => t.key), [destination + "_providers"]);
    for (const invalid of [{status:"pending"}, {status:"suspended"}, {activationState:"payment_required"}, {archivedAt:"2026-01-01"}, {licenseExpiryDate:"2020-01-01"}]) {
      assert.deepEqual(resolveHubProviderTargets(agent, {...specialist, ...invalid}), []);
      assert.equal(canOpenProviderOpportunities(agent, {...general, ...invalid}), false);
    }
  }
});

test("the provider destination overrides mismatched legacy categories and services", () => {
  const { canOpenProviderOpportunities } = loadTsModule("../lib/redesign-chat02-provider-helpers.ts");
  const user = { role: "user" };
  const profile = { status: "approved", kind: "general", categories: ["legal", "marketing"], services: [{category: "construction"}] };
  assert.deepEqual(resolveHubProviderTargets(user, {...profile, destination: "services"}), []);
  assert.equal(canOpenProviderOpportunities(user, {...profile, destination: "marketing"}), false);
});

test("unapproved requested categories cannot add a separate provider workspace", () => {
  const profile = {status:"approved", kind:"general", categories:["legal"], requestedCategories:["marketing"]};
  assert.deepEqual(resolveHubProviderTargets({role:"owner"}, profile).map(t=>t.key), ["legal_providers"]);
});

test("unverified v2 providers without a projected activation state cannot access workspaces", () => {
  const user = {role: "viewer"};
  const profile = { status:"approved", onboardingVersion:2, identityVerified:false, destination:"legal" };
  assert.deepEqual(resolveHubProviderTargets(user, profile), []);
  assert.equal(resolveEffectiveActivationState(profile), "identity_required");
});

test("empty license files are rejected before upload", () => {
  const {validateUploadFile} = loadTsModule("../lib/redesign-chat02-provider-helpers.ts");
  assert.equal(validateUploadFile({type:"application/pdf", size:0}).valid,false);
});
