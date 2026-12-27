import { useEffect, useState } from "react";
import { providerApi, type ProviderProfile } from "@/lib/providers";

export function useProviderProfile(userId?: string) {
  const [result, setResult] = useState<{ userId: string; profile: ProviderProfile | null }>();

  useEffect(() => {
    if (!userId) return;
    let current = true;
    providerApi.mine()
      .then(({ data }) => {
        if (current) setResult({ userId, profile: data || null });
      })
      .catch(() => {
        if (current) setResult({ userId, profile: null });
      });
    return () => { current = false; };
  }, [userId]);

  return {
    profile: result?.userId === userId ? result?.profile : null,
    loading: Boolean(userId && result?.userId !== userId),
  };
}
