import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  flexRender,
} from "@tanstack/react-table";
import Papa from "papaparse";
import {
  Data,
  Row,
  fields,
  inr,
  money,
  editable,
  modules,
} from "../lib/catalog";
import { Button } from "./button";
import { Download, Plus, X } from "lucide-react";
export function csv(rows: Row[], name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", Papa.unparse(rows, { escapeFormulae: true })], {
      type: "text/csv",
    }),
  );
  a.download = name + ".csv";
  a.click();
  URL.revokeObjectURL(a.href);
}
export const label = (r: Row) =>
  String(
    r.name ||
      r.sku ||
      (r.purchase
        ? "PO " +
          r.purchase +
          " · variant " +
          r.variant +
          " · " +
          r.received +
          "/" +
          r.units
        : "#" + r.id),
  );
export function Records({
  t,
  d,
  readonly,
  own,
  today,
  save,
  initial,
}: {
  t: string;
  d: Data;
  readonly: boolean;
  own: boolean;
  today: string;
  save: (p: unknown) => Promise<boolean>;
  initial: string;
}) {
  const [q, query] = useState(initial),
    [edit, set] = useState<Row | null>(null),
    [preview, batch] = useState<Row[]>([]),
    [slip, show] = useState<Row | null>(null);
  const { register, handleSubmit, reset } = useForm<Row>();
  const specs = fields(t);
  const choices = (key: string) =>
    d[key] ||
    (key === "employee" ? d.people : key === "shift" ? d.shifts : []) ||
    [];
  const display = (r: Row, k: string) => {
    if (k === "id") return "#" + r.id;
    if (
      money.includes(k) ||
      (k === "overtime" && ["salary", "payroll"].includes(t))
    )
      return inr(+r[k]);
    const found = choices(k).find((x) => x.id === r[k]);
    return found ? label(found) + " · " + r[k] : String(r[k] ?? "");
  };
  function open(row: Row = {}) {
    const defaults: Row = {};
    for (const f of specs)
      defaults[f.name] =
        f.type === "!"
          ? Number(row[f.name] || 0) / 100
          : (row[f.name] ??
            (f.type === "~"
              ? today
              : f.type === "%"
                ? today.slice(0, 7)
                : f.type === "*"
                  ? f.name === "arrival"
                    ? "10:00"
                    : "18:00"
                  : f.name === "location"
                    ? d.balance?.find((x) => x.variant === row.id)?.location ||
                      ""
                    : f.name === "entitlement"
                      ? 18
                      : ""));
    reset(defaults);
    set(row);
  }
  const keys = Object.keys(d[t][0] || {}).filter(
    (k) => !["branch", "period"].includes(k),
  );
  const rows = d[t].filter((r) =>
    q.startsWith("#")
      ? String(r.id) === q.slice(1)
      : !q ||
        keys.some((k) => display(r, k).toLowerCase().includes(q.toLowerCase())),
  );
  const columns = keys.map((k) => ({
    accessorKey: k,
    header: k,
    cell: ({ row }: { row: { original: Row } }) => display(row.original, k),
  }));
  // React Compiler skips this hook. Keep the table local and uncompiled.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    autoResetPageIndex: false,
    initialState: { pagination: { pageIndex: 0, pageSize: 15 } },
  });
  const send = async (p: unknown) => {
    if (await save(p)) {
      set(null);
      batch([]);
    }
  };
  const actions = (r: Row) => {
    if (readonly)
      return t === "payroll" ? (
        <button onClick={() => show(r)}>Slip</button>
      ) : null;
    const acts: string[] = [];
    if (!own) {
      if (["Pending", "Review"].includes(String(r.status)))
        acts.push("Approve", "Reject");
      if (r.status === "Approved" && ["payroll", "expense"].includes(t))
        acts.push("Pay");
      if (t === "task" && r.status === "Completed") acts.push("Verify");
      if (t === "complaint" && r.status === "Open") acts.push("Resolve");
    }
    if (t === "task" && r.status === "Open") acts.push("Complete");
    return (
      <div className="flex gap-1">
        {!own && editable.includes(t) && (
          <button onClick={() => open(r)}>Edit</button>
        )}
        {t === "payroll" && <button onClick={() => show(r)}>Slip</button>}
        {acts.map((action) => (
          <button
            key={action}
            onClick={() =>
              confirm(action + " " + t + " #" + r.id + "?") &&
              send({ table: t, id: r.id, action })
            }
          >
            {action}
          </button>
        ))}
      </div>
    );
  };
  return (
    <>
      {own && t === "absence" && (
        <p>Leave remaining this year · {d.people[0].remaining} days</p>
      )}
      <div className="tools">
        <input
          placeholder="Filter records…"
          value={q}
          onChange={(e) => {
            query(e.target.value);
            table.setPageIndex(0);
          }}
        />
        <button
          onClick={() =>
            csv(
              rows.map((r) =>
                Object.fromEntries(keys.map((k) => [k, display(r, k)])),
              ),
              t,
            )
          }
        >
          <Download size={15} /> CSV
        </button>
        {!readonly && ["product", "variant", "movement"].includes(t) && (
          <label className="upload">
            Import CSV
            <input
              hidden
              type="file"
              accept=".csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file)
                  Papa.parse<Row>(file, {
                    header: true,
                    skipEmptyLines: true,
                    complete: (x) => {
                      if (
                        x.errors.length ||
                        !x.data.length ||
                        x.data.length > 200 ||
                        specs.some((s) => !x.meta.fields?.includes(s.name))
                      )
                        alert(
                          "Use 1–200 rows with columns: " +
                            specs.map((s) => s.name),
                        );
                      else batch(x.data);
                    },
                  });
                e.target.value = "";
              }}
            />
          </label>
        )}
        {!readonly &&
          own &&
          t === "attendance" &&
          ["Check in", "Check out"].map((action) => (
            <button key={action} onClick={() => send({ table: t, action })}>
              {action}
            </button>
          ))}
        {!readonly &&
          !!specs.length &&
          (!own || ["absence", "correction"].includes(t)) && (
            <Button onClick={() => open()}>
              <Plus size={16} />
              {t === "payroll" ? "Generate payroll" : "New record"}
            </Button>
          )}
      </div>
      <section>
        <div className="scroll">
          <table>
            <thead>
              {table.getHeaderGroups().map((g) => (
                <tr key={g.id}>
                  <th />{" "}
                  {g.headers.map((h) => (
                    <th key={h.id} onClick={h.column.getToggleSortingHandler()}>
                      {h.id} {h.column.getIsSorted() || ""}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((r) => (
                <tr key={r.id}>
                  <td>{actions(r.original)}</td>
                  {r.getVisibleCells().map((c) => (
                    <td
                      key={c.id}
                      className={c.column.id === "status" ? "status" : ""}
                    >
                      {flexRender(c.column.columnDef.cell, c.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer>
          {rows.length ? rows.length + " records" : "No matching records"}{" "}
          <button
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            Previous
          </button>
          {table.getState().pagination.pageIndex + 1}
          <button
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            Next
          </button>
        </footer>
      </section>
      {edit && (
        <div className="veil">
          <form
            className="modal"
            onSubmit={handleSubmit((values) =>
              send({ table: t, id: edit.id, values }),
            )}
          >
            <button
              type="button"
              className="float-right"
              onClick={() => set(null)}
            >
              <X />
            </button>
            <h3>
              {modules[t].split("|")[1]} · {edit.id ? "Edit" : "New"}
            </h3>
            {t === "payroll" && (
              <p>
                Adjustments in ₹ apply to every unlocked active employee. This
                replaces draft calculations.
              </p>
            )}
            {t === "attendance" && (
              <p>Same-day register. Saving replaces the selected day.</p>
            )}
            <div className="grid sm:grid-cols-2 gap-4 my-5">
              {specs
                .filter((f) => !own || f.name !== "employee")
                .map((f) => (
                  <label key={f.name}>
                    {f.name}
                    {f.type === "!" ? " (₹)" : ""}
                    {f.ref || f.options ? (
                      <select required {...register(f.name)}>
                        <option value="">Select…</option>
                        {f.options
                          ? f.options.map((o) => <option key={o}>{o}</option>)
                          : choices(f.ref).map((x) => (
                              <option key={x.id} value={x.id}>
                                #{x.id} · {label(x)}
                              </option>
                            ))}
                      </select>
                    ) : (
                      <input
                        required={f.type !== "?"}
                        type={
                          (
                            {
                              "~": "date",
                              "*": "time",
                              "%": "month",
                              "#": "number",
                              "!": "number",
                            } as Record<string, string>
                          )[f.type] || "text"
                        }
                        step={f.type === "!" ? ".01" : undefined}
                        {...register(f.name)}
                      />
                    )}
                  </label>
                ))}
            </div>
            <Button>Save record</Button>
          </form>
        </div>
      )}
      {!!preview.length && (
        <div className="veil">
          <article className="modal">
            <h3>Import {preview.length} records</h3>
            <pre className="overflow-auto">
              {Papa.unparse(preview.slice(0, 8))}
            </pre>
            <button onClick={() => batch([])}>Cancel</button>
            <Button
              onClick={() =>
                send(preview.map((values) => ({ table: t, values })))
              }
            >
              Validate & import
            </Button>
          </article>
        </div>
      )}
      {slip && (
        <div className="veil">
          <article className="modal slip">
            <h3>ABLE · Fictional salary slip</h3>
            {keys.map((k) => (
              <p key={k}>
                {k} <b className="float-right">{display(slip, k)}</b>
              </p>
            ))}
            <button onClick={() => show(null)}>Close</button>
            <Button onClick={() => window.print()}>Print / PDF</Button>
          </article>
        </div>
      )}
    </>
  );
}
