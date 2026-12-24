import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { createStaff, listStaff, updateStaff } from "../../api/staff";
import { errorText } from "../../api/http";
import type { Staff } from "../../api/types";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Button, Card, DataTable, ErrorBanner, Field, Input, Pagination, Select, SlideOverDrawer, Switch, type Column } from "../../components/ui/ui";
import { formatDateShort } from "../../lib/format";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";
import { useDebounced } from "../../lib/use-debounced";
import { SearchBox, StatusBadge } from "../widgets";

export function StaffPage() {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const [active, setActive] = useState("true");
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const [drawer, setDrawer] = useState<"create" | Staff | null>(null);
  const query = useQuery({
    queryKey: ["staff", companyId, debounced, active, limit, offset],
    queryFn: () => listStaff(companyId, { search: debounced, isActive: active === "all" ? undefined : active, limit, offset }),
  });

  const columns: Column<Staff>[] = [
    { key: "name", header: "Staff name", render: (row) => <div className="font-medium">{row.name}</div> },
    { key: "phone", header: "Phone", render: (row) => row.phone || "—" },
    { key: "status", header: "Status", render: (row) => <StatusBadge status={row.isActive ? "active" : "inactive"} /> },
    { key: "updated", header: "Updated", render: (row) => formatDateShort(row.updatedAt) },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex justify-end gap-1.5">
          <Button size="sm" disabled={billingReadOnly} onClick={() => setDrawer(row)}>Edit</Button>
          <Link to={`/sales?staffId=${row.id}`} className="inline-flex items-center rounded-lg border border-control-border bg-white px-2.5 py-1 text-[12px] font-medium hover:bg-surface-subtle">View sales</Link>
          <ToggleStaff staff={row} onDone={() => queryClient.invalidateQueries({ queryKey: ["staff", companyId] })} />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Staff" actions={<Button variant="primary" disabled={billingReadOnly} onClick={() => setDrawer("create")}>Add staff</Button>} />
      <PageBody>
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2.5 border-b border-border bg-surface-subtle p-3.5">
            <SearchBox value={search} onChange={(value) => { setSearch(value); setOffset(0); }} placeholder="Search name or phone" />
            <Select value={active} onChange={(event) => { setActive(event.target.value); setOffset(0); }} className="w-auto">
              <option value="true">Active</option>
              <option value="false">Inactive</option>
              <option value="all">All</option>
            </Select>
          </div>
          <DataTable columns={columns} rows={query.data?.items ?? []} rowKey={(row) => row.id} loading={query.isLoading} empty={<div>No staff yet</div>} />
          <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => { setLimit(nextLimit); setOffset(nextOffset); }} />
        </Card>
        {query.isError ? <ErrorBanner message={errorText(query.error)} /> : null}
      </PageBody>
      <StaffDrawer
        key={drawer === null ? "closed" : drawer === "create" ? "create" : drawer.id}
        open={drawer !== null}
        staff={drawer && drawer !== "create" ? drawer : null}
        onClose={() => setDrawer(null)}
        onSaved={async () => {
          await queryClient.invalidateQueries({ queryKey: ["staff", companyId] });
          setDrawer(null);
        }}
      />
    </>
  );
}

function ToggleStaff({ staff, onDone }: { staff: Staff; onDone: () => void }) {
  const { companyId, company } = useShop();
  const mutation = useMutation({
    mutationFn: () => updateStaff(companyId, staff.id, { isActive: !staff.isActive }),
    onSuccess: () => {
      pushToast("success", staff.isActive ? "Staff deactivated" : "Staff reactivated");
      onDone();
    },
    onError: (error) => pushToast("error", errorText(error)),
  });
  return <Button size="sm" disabled={company.billing.readOnly || mutation.isPending} onClick={() => mutation.mutate()}>{staff.isActive ? "Deactivate" : "Reactivate"}</Button>;
}

function StaffDrawer({ open, staff, onClose, onSaved }: { open: boolean; staff: Staff | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const [name, setName] = useState(staff?.name ?? "");
  const [phone, setPhone] = useState(staff?.phone ?? "");
  const [active, setActive] = useState(staff?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      if (!name.trim()) throw new Error("Name is required");
      if (staff) {
        const body: { name?: string; phone?: string; isActive?: boolean } = {};
        if (name.trim() !== staff.name) body.name = name.trim();
        if (phone.trim() !== staff.phone) body.phone = phone.trim();
        if (active !== staff.isActive) body.isActive = active;
        if (Object.keys(body).length === 0) throw new Error("No fields to update");
        return updateStaff(companyId, staff.id, body);
      }
      return createStaff(companyId, { name: name.trim(), phone: phone.trim() || undefined, isActive: active });
    },
    onSuccess: async () => {
      pushToast("success", staff ? "Staff saved" : "Staff added");
      await onSaved();
    },
    onError: (err) => setError(errorText(err)),
  });
  return (
    <SlideOverDrawer open={open} title={staff ? "Edit staff" : "New staff"} onClose={onClose}>
      <div className="space-y-3">
        <ErrorBanner message={error} />
        <Field label="Name"><Input value={name} onChange={(event) => setName(event.target.value)} /></Field>
        <Field label="Phone"><Input value={phone} onChange={(event) => setPhone(event.target.value)} /></Field>
        <Switch checked={active} onChange={setActive} label="Active" />
        {!active ? <p className="text-[12px] text-draft">Deactivated staff cannot be picked on new sales and will block posting existing drafts assigned to them. Staff are never deleted.</p> : null}
        <Button variant="primary" disabled={billingReadOnly || save.isPending} onClick={() => save.mutate()}>Save staff</Button>
      </div>
    </SlideOverDrawer>
  );
}
