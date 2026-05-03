import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";

export interface Branch {
  id: string;
  company_id: string;
  name: string;
  type: "retail" | "warehouse";
  source_branch_id: string | null;
  address: string | null;
  active: boolean;
}

interface BranchContextValue {
  branches: Branch[];
  activeBranch: Branch | null;
  setActiveBranchId: (id: string) => void;
  reload: () => Promise<void>;
  loading: boolean;
}

const BranchContext = createContext<BranchContextValue | undefined>(undefined);
const KEY = "active_branch_id";

export function BranchProvider({ children }: { children: ReactNode }) {
  const { company } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [activeId, setActiveId] = useState<string | null>(
    typeof window !== "undefined" ? localStorage.getItem(KEY) : null,
  );
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!company) {
      setBranches([]);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from("branches")
      .select("*")
      .eq("company_id", company.id)
      .eq("active", true)
      .order("name");
    const list = (data ?? []) as Branch[];
    setBranches(list);
    if (list.length > 0 && (!activeId || !list.find((b) => b.id === activeId))) {
      const id = list[0].id;
      setActiveId(id);
      localStorage.setItem(KEY, id);
    }
    setLoading(false);
  }, [company, activeId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const setActiveBranchId = (id: string) => {
    setActiveId(id);
    localStorage.setItem(KEY, id);
  };

  const activeBranch = branches.find((b) => b.id === activeId) ?? null;

  return (
    <BranchContext.Provider value={{ branches, activeBranch, setActiveBranchId, reload, loading }}>
      {children}
    </BranchContext.Provider>
  );
}

export function useBranch() {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error("useBranch must be used within BranchProvider");
  return ctx;
}