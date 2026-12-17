import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { getBusinessHours, getServices } from "@/lib/public-data.functions";

export const servicesQuery = queryOptions({
  queryKey: ["services"],
  queryFn: () => getServices(),
  staleTime: 60_000,
});

export const hoursQuery = queryOptions({
  queryKey: ["hours"],
  queryFn: () => getBusinessHours(),
  staleTime: 60_000,
});

export type Service = Awaited<ReturnType<typeof getServices>>[number];
export type BusinessHour = Awaited<ReturnType<typeof getBusinessHours>>[number];

export interface AuthUser {
  id: string;
  email: string;
  isAdmin: boolean;
}

// Drives what the header shows; pages are protected by the sign-in gate and database rules.
export const authQuery = queryOptions({
  queryKey: ["auth"],
  queryFn: async (): Promise<AuthUser | null> => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
    return { id: user.id, email: user.email ?? "", isAdmin: isAdmin === true };
  },
  staleTime: 5 * 60_000,
});
