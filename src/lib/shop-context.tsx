import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Company } from "../api/types";

const STORAGE_KEY = "mretail.companyId";

type ShopValue = {
  companies: Company[];
  company: Company;
  companyId: string;
  setCompanyId: (id: string) => void;
};

const ShopContext = createContext<ShopValue | null>(null);

export function ShopProvider({ companies, children }: { companies: Company[]; children: ReactNode }) {
  const queryClient = useQueryClient();
  const [companyId, setCompanyIdState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved && companies.some((company) => company.id === saved) ? saved : companies[0]?.id ?? "";
  });

  useEffect(() => {
    if (!companies.some((company) => company.id === companyId) && companies[0]) {
      setCompanyIdState(companies[0].id);
      localStorage.setItem(STORAGE_KEY, companies[0].id);
    }
  }, [companies, companyId]);

  const value = useMemo<ShopValue>(() => {
    const company = companies.find((item) => item.id === companyId) ?? companies[0];
    return {
      companies,
      company,
      companyId: company.id,
      setCompanyId: (id: string) => {
        localStorage.setItem(STORAGE_KEY, id);
        setCompanyIdState(id);
        queryClient.removeQueries({
          predicate: (query) => query.queryKey[0] !== "me" && query.queryKey[0] !== "companies",
        });
      },
    };
  }, [companies, companyId, queryClient]);

  if (!value.company) return null;
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const value = useContext(ShopContext);
  if (!value) throw new Error("Shop context is missing");
  return value;
}
