import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "super_admin" | "owner" | "admin" | "supervisor" | "cashier" | "stocker";

export interface UserRole {
  role: AppRole;
  company_id: string | null;
}

export interface RolePermission {
  role: AppRole;
  module: string;
  enabled: boolean;
}

export interface CompanyInfo {
  id: string;
  name: string;
  logo_url: string | null;
  contact_email: string | null;
  subscription_status: "active" | "inactive" | "trial";
  plan_type: "basic" | "pro" | "enterprise";
  trial_ends_at: string | null;
  module_customer_portal?: boolean;
  customer_portal_slug?: string | null;
  portal_min_order?: number;
  portal_welcome?: string | null;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  roles: UserRole[];
  company: CompanyInfo | null;
  loading: boolean;
  isSuperAdmin: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  isCashier: boolean;
  can: (module: string) => boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [permissions, setPermissions] = useState<RolePermission[]>([]);
  const [company, setCompany] = useState<CompanyInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUserData = async (uid: string) => {
    const { data: rolesData } = await supabase
      .from("user_roles")
      .select("role, company_id")
      .eq("user_id", uid);
    const userRoles = (rolesData ?? []) as UserRole[];
    setRoles(userRoles);

    const { data: permsData } = await supabase
      .from("role_permissions")
      .select("role, module, enabled");
    setPermissions((permsData ?? []) as RolePermission[]);

    const companyId = userRoles.find((r) => r.company_id)?.company_id;
    if (companyId) {
      const { data: companyData } = await supabase
        .from("companies")
        .select("*")
        .eq("id", companyId)
        .maybeSingle();
      setCompany((companyData as CompanyInfo) ?? null);
    } else {
      setCompany(null);
    }
  };

  const refresh = async () => {
    if (user) await loadUserData(user.id);
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) {
        setTimeout(() => {
          loadUserData(sess.user.id).finally(() => setLoading(false));
        }, 0);
      } else {
        setRoles([]);
        setCompany(null);
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session: sess } }) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) {
        loadUserData(sess.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setRoles([]);
    setCompany(null);
  };

  const isSuperAdmin = roles.some((r) => r.role === "super_admin");
  const isOwner = roles.some((r) => r.role === "owner");
  const isAdmin = roles.some((r) => r.role === "admin");
  const isCashier = roles.some((r) => r.role === "cashier");

  const can = (module: string): boolean => {
    if (isSuperAdmin) return true;
    const userRoleNames = roles.map((r) => r.role);
    if (userRoleNames.length === 0) return false;
    return userRoleNames.some((rn) => {
      const perm = permissions.find((p) => p.role === rn && p.module === module);
      return perm ? perm.enabled : true;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        roles,
        company,
        loading,
        isSuperAdmin,
        isOwner,
        isAdmin,
        isCashier,
        can,
        refresh,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
