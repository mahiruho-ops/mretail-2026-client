import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { getMe } from "../../api/auth";
import { createCompany, listCompanies } from "../../api/companies";
import { errorText } from "../../api/http";
import { CompanyFields, companyPayload, emptyCompanyForm } from "../../components/forms/CompanyFields";
import { Button, Card, ErrorBanner } from "../../components/ui/ui";
import { subscribeSubscriptionRequired } from "../../lib/billing-bus";
import { ShopProvider } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";

export function AuthGate() {
  const me = useQuery({ queryKey: ["me"], queryFn: getMe, retry: false });
  const companies = useQuery({ queryKey: ["companies"], queryFn: listCompanies, enabled: me.isSuccess, retry: false });

  if (me.isLoading || (me.isSuccess && companies.isLoading)) {
    return <BootScreen label="Checking your session" />;
  }
  if (me.isError) {
    return <BootScreen label={errorText(me.error)} pending={me.isFetching} onRetry={() => void me.refetch()} />;
  }
  if (companies.isError) {
    return <BootScreen label={errorText(companies.error)} pending={companies.isFetching} onRetry={() => void companies.refetch()} />;
  }
  if (!companies.data) return <BootScreen label="Loading shops" />;
  if (companies.data.length === 0) return <ShopOnboardingPage />;
  return (
    <ShopProvider companies={companies.data}>
      <SubscriptionRecovery />
      <Outlet />
    </ShopProvider>
  );
}

function SubscriptionRecovery() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    let last = 0;
    return subscribeSubscriptionRequired((message) => {
      const now = Date.now();
      if (now - last < 2000) return;
      last = now;
      void queryClient.invalidateQueries({ queryKey: ["companies"] });
      void queryClient.invalidateQueries({ queryKey: ["billing"] });
      pushToast("warning", message);
      if (location.pathname !== "/billing") navigate("/billing");
    });
  }, [location.pathname, navigate, queryClient]);
  return null;
}

function BootScreen({ label, onRetry, pending = false }: { label: string; onRetry?: () => void; pending?: boolean }) {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-6">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <div className="text-[13px] text-ink-secondary">{label}</div>
        {onRetry ? (
          <Button onClick={onRetry} disabled={pending}>
            {pending ? "Retrying" : "Retry"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function ShopOnboardingPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyCompanyForm);
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: createCompany,
    onSuccess: async (company) => {
      localStorage.setItem("mretail.companyId", company.id);
      await queryClient.invalidateQueries({ queryKey: ["companies"] });
      pushToast("success", `${company.legalName} is ready`);
      navigate("/");
    },
    onError: (err) => setError(errorText(err)),
  });

  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-4 py-10">
      <Card className="w-full max-w-lg p-6">
        <div className="mb-5">
          <div className="font-mono-code text-[12px] text-brand">mRetail</div>
          <h1 className="mt-1 text-[16px] font-semibold tracking-[-0.02em]">Create your first shop</h1>
          <p className="mt-1 text-[12.5px] text-[#757973]">A shop gets piece, kg, and litre units, plus a built-in Cash customer.</p>
        </div>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const payload = companyPayload(form);
            if (!payload.ok) {
              setError(payload.message);
              return;
            }
            setError(null);
            mutation.mutate(payload.body);
          }}
        >
          <ErrorBanner message={error} />
          <CompanyFields form={form} onChange={setForm} />
          <Button variant="primary" type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Creating shop" : "Create shop"}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function HomeRedirect() {
  return <Navigate to="/" replace />;
}
