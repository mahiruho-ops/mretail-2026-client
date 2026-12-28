import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { createUnit, listUnits, updateUnit } from "../../api/units";
import { errorText } from "../../api/http";
import type { Unit } from "../../api/types";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Button, Card, DataTable, ErrorBanner, Field, Input, Select, SlideOverDrawer, type Column } from "../../components/ui/ui";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";
import { Mono, StatusBadge } from "../widgets";

export function UnitsPage() {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const queryClient = useQueryClient();
  const units = useQuery({ queryKey: ["units", companyId], queryFn: () => listUnits(companyId) });
  const [drawer, setDrawer] = useState<"create" | Unit | null>(null);
  const bases = (units.data ?? []).filter((unit) => unit.baseUnitId === null);

  const columns: Column<Unit>[] = [
    { key: "name", header: "Unit", render: (unit) => <div><div className="font-medium">{unit.name}</div><Mono>{unit.code}</Mono></div> },
    { key: "base", header: "Base", render: (unit) => bases.find((base) => base.id === (unit.baseUnitId ?? unit.id))?.name ?? "—" },
    { key: "factor", header: "Factor", align: "right", render: (unit) => <span className="tabular-nums">{unit.factor}</span> },
    { key: "status", header: "Status", render: (unit) => <StatusBadge status={unit.isActive ? "active" : "inactive"} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (unit) => (
        <Button size="sm" disabled={billingReadOnly} onClick={() => setDrawer(unit)}>
          Edit
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Units" actions={<Button variant="primary" disabled={billingReadOnly} onClick={() => setDrawer("create")}>Add pack unit</Button>} />
      <PageBody>
        <Card className="overflow-hidden">
          <DataTable columns={columns} rows={grouped(units.data ?? [])} rowKey={(unit) => unit.id} loading={units.isLoading} empty={<div>No units yet</div>} />
        </Card>
        {units.isError ? <ErrorBanner message={errorText(units.error)} /> : null}
      </PageBody>
      <UnitDrawer
        key={drawer === null ? "closed" : drawer === "create" ? "create" : drawer.id}
        open={drawer !== null}
        mode={drawer}
        bases={bases}
        onClose={() => setDrawer(null)}
        onSaved={async () => {
          await queryClient.invalidateQueries({ queryKey: ["units", companyId] });
          setDrawer(null);
        }}
      />
    </>
  );
}

function grouped(units: Unit[]) {
  const bases = units.filter((unit) => !unit.baseUnitId);
  const rows: Unit[] = [];
  for (const base of bases) {
    rows.push(base);
    rows.push(...units.filter((unit) => unit.baseUnitId === base.id));
  }
  return rows;
}

function UnitDrawer({
  open,
  mode,
  bases,
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: "create" | Unit | null;
  bases: Unit[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const editing = mode && mode !== "create" ? mode : null;
  const [name, setName] = useState(editing?.name ?? "");
  const [code, setCode] = useState(editing?.code ?? "");
  const [baseUnitId, setBaseUnitId] = useState(editing?.baseUnitId ?? bases[0]?.id ?? "");
  const [factor, setFactor] = useState(editing ? String(editing.factor) : "");
  const [active, setActive] = useState(editing?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!editing && !baseUnitId && bases[0]) setBaseUnitId(bases[0].id);
  }, [editing, baseUnitId, bases]);

  const save = useMutation({
    mutationFn: async () => {
      if (editing) {
        const body: { name?: string; code?: string; isActive?: boolean } = {};
        if (name.trim() !== editing.name) body.name = name.trim();
        if (code.trim().toUpperCase() !== editing.code) body.code = code.trim().toUpperCase();
        if (active !== editing.isActive) body.isActive = active;
        if (Object.keys(body).length === 0) return editing;
        return updateUnit(companyId, editing.id, body);
      }
      const parsed = Number(factor);
      if (!name.trim() || !code.trim() || !baseUnitId || !(parsed > 0)) throw new Error("Name, code, base unit, and a factor above 0 are required");
      return createUnit(companyId, { name: name.trim(), code: code.trim().toUpperCase(), baseUnitId, factor: parsed });
    },
    onSuccess: async () => {
      pushToast("success", editing ? "Unit updated" : "Unit created");
      await onSaved();
    },
    onError: (err) => setError(errorText(err)),
  });

  return (
    <SlideOverDrawer open={open} title={editing ? "Edit unit" : "New pack unit"} onClose={onClose}>
      <div className="space-y-3">
        <ErrorBanner message={error} />
        <Field label="Name"><Input value={name} onChange={(event) => setName(event.target.value)} /></Field>
        <Field label="Code"><Input className="font-mono-code uppercase" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} /></Field>
        {editing ? (
          <p className="text-[12px] text-ink-muted">Factor {editing.factor} and the base unit stay fixed. They are not sent on update.</p>
        ) : (
          <>
            <Field label="Base unit">
              <Select value={baseUnitId} onChange={(event) => setBaseUnitId(event.target.value)}>
                {bases.map((base) => <option key={base.id} value={base.id}>{base.name}</option>)}
              </Select>
            </Field>
            <Field label="Factor" hint="How many base units are in one of this pack.">
              <Input value={factor} inputMode="decimal" onChange={(event) => setFactor(event.target.value)} />
            </Field>
          </>
        )}
        {editing ? (
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
            Active
          </label>
        ) : null}
        <Button variant="primary" disabled={billingReadOnly || save.isPending} onClick={() => save.mutate()}>{editing ? "Save unit" : "Create unit"}</Button>
      </div>
    </SlideOverDrawer>
  );
}
