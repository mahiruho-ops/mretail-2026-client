import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { fetchCompanyLogoBlob } from "../api/companies";

export function useCompanyLogoUrl(companyId: string, hasLogo: boolean, logoUpdatedAt: string | null) {
  const query = useQuery({
    queryKey: ["company-logo", companyId, logoUpdatedAt],
    queryFn: () => fetchCompanyLogoBlob(companyId, logoUpdatedAt),
    enabled: Boolean(companyId) && hasLogo,
    staleTime: 60 * 60 * 1000,
  });
  const blob = hasLogo ? query.data : null;
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return hasLogo ? url : null;
}
