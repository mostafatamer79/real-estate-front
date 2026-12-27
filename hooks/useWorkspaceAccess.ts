"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSettings } from "@/context/SettingsContext";
import { canOpenWorkspace, isPropertyAccount } from "@/lib/redesign-department-navigation";
import { useAuth } from "./useAuth";

export function useWorkspaceAccess(department: "legal" | "marketing" | "finance") {
  const { user, isLoading } = useAuth({ refreshAccess: true });
  const { settings } = useSettings();
  const router = useRouter();
  const agentDepartments = settings.uiFlags?.show_agents_all_departments_access
    ? settings.textOverrides?.agents_accessible_departments : undefined;
  const allowed = canOpenWorkspace(user, department, agentDepartments);
  useEffect(() => {
    if (!isLoading && !allowed) router.replace(user ? "/department-hub" : "/login");
  }, [allowed, isLoading, user, router]);

  return { allowed, propertyAccount: isPropertyAccount(user?.role) };
}
