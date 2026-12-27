const keys: Record<string, string> = {
  properties: "admin.dept.real_estate",
  offers: "admin.dept.offers",
  orders: "admin.dept.orders",
  marketing: "admin.dept.marketing",
  legal: "admin.dept.legal",
  finance: "admin.dept.finance",
  financial: "admin.dept.finance",
  employees: "admin.dept.hr",
};

export function eligibleAdministrationKeys(eligible: string[]) {
  return new Set(eligible.map(dept => keys[dept]).filter(Boolean));
}

export function eligiblePackages<T extends { administrations?: string[] }>(packages: T[], eligible: string[]): T[] {
  if (!eligible.length) return [];
  const allowed = eligibleAdministrationKeys(eligible);
  return packages.flatMap(pkg => {
    if (!pkg.administrations?.length) return [pkg];
    const administrations = [...new Set(pkg.administrations.map(key => keys[key] || key).filter(key => allowed.has(key)))];
    return administrations.length ? [{...pkg, administrations}] : [];
  });
}

// Only used until the admin creates the target account. The API checks the saved role again.
export function newAccountDepartments(role: string, assigned: string[]) {
  if (["agent", "broker", "owner"].includes(role)) return ["offers", "orders", "properties", "finance", "employees"];
  if (["legal", "marketing", "finance"].includes(role)) return [role, "employees"];
  return [...new Set([...(role === "employee" ? assigned : []), "employees"])];
}
