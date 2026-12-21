import { z } from "zod";
import { demo, snapshot, User, db, today } from "./server";
import { report, sum } from "./report";
import { inr } from "./catalog";
import { Row } from "./catalog";
const intents: Record<string, RegExp> = {
  loss: /loss|missing|damage|இழப்பு/,
  department: /department|துறை/,
  low: /stock|running out|சரக்கு|இருப்பு/,
  absent: /absent|absence|வராத|வரவில்லை/,
  payroll: /payroll|salary|சம்பள/,
  overtime: /overtime|கூடுதல் நேர/,
  late: /delay|late|தாமத/,
  orders: /purchase|orders|கொள்முதல்/,
  expenses: /expense|செலவு/,
  tasks: /task|பணி|வேலை/,
  summary: /report|summar|overview|அறிக்கை|சுருக்க/,
};
export function mode() {
  if (demo) return "offline";
  return process.env.AI_MODEL &&
    process.env.AI_URL &&
    (process.env.AI_MODE === "ollama" ||
      (process.env.AI_MODE === "openai" && process.env.AI_KEY))
    ? process.env.AI_MODE
    : "offline";
}
export async function ask(u: User, input: unknown) {
  const question = z.string().trim().min(1).max(500).parse(input);
  const ta = /[\u0b80-\u0bff]/.test(question);
  let topic = Object.keys(intents).find((k) =>
    intents[k].test(question.toLowerCase()),
  );
  let provider = mode();
  if (provider !== "offline") {
    try {
      const messages = [
        {
          role: "system",
          content:
            "Classify only. Return exactly one word: " +
            Object.keys(intents).join(", ") +
            ", unknown",
        },
        { role: "user", content: question },
      ];
      const result = await fetch(process.env.AI_URL!, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(provider === "openai"
            ? { Authorization: "Bearer " + process.env.AI_KEY }
            : {}),
        },
        body: JSON.stringify({
          model: process.env.AI_MODEL,
          messages,
          stream: false,
        }),
        signal: AbortSignal.timeout(8000),
      }).then((r) => r.json());
      const intent = String(
        result.message?.content ?? result.choices?.[0]?.message?.content,
      ).trim();
      topic = Object.hasOwn(intents, intent) ? intent : undefined;
    } catch {
      provider = "offline";
    }
  }
  const d = await snapshot(u),
    day = today(),
    m = day.slice(0, 7),
    r = report(d, day);
  let rows: Row[] = [],
    range = day,
    title = "",
    source = "";
  const set = (
    en: string,
    tamil: string,
    s: string,
    items: Row[],
    period = day,
  ) => {
    title = ta ? tamil : en;
    source = s;
    rows = items;
    range = period;
  };
  const staff = (id: Row[string]) =>
    (d.employee || d.people).find((e) => e.id === id)?.name || id;
  if (topic === "summary" && !u.own)
    set(
      "Operations",
      "கடை சுருக்கம்",
      "Dashboard · authorized records",
      Object.entries(r.metrics).map(([metric, value]) => ({ metric, value })),
      day + " / " + m,
    );
  if (topic === "absent" && d.attendance)
    set(
      "Absent today",
      "இன்று வராதவர்கள்",
      "Attendance",
      r.att
        .filter((x) => x.status === "Absent")
        .map((x) => ({ id: x.id, name: staff(x.employee) })),
    );
  if (topic === "low" && d.balance)
    set(
      "At or below reorder level",
      "குறைந்த இருப்பு",
      "Balances",
      r.stock
        .filter((x) => x.low)
        .map((x) => ({ sku: x.sku, name: x.name, units: x.quantity })),
    );
  if (topic === "orders" && d.purchase)
    set(
      "Pending orders",
      "நிலுவை ஆர்டர்கள்",
      "Purchase",
      d.purchase.filter((x) => x.status === "Pending"),
    );
  if (topic === "late" && d.purchase)
    set(
      "Overdue deliveries",
      "தாமதமான விநியோகம்",
      "Purchase",
      d.purchase
        .filter(
          (x) =>
            ["Approved", "Partial"].includes(String(x.status)) &&
            String(x.due) < day,
        )
        .map((x) => ({
          id: x.id,
          supplier: d.supplier.find((s) => s.id === x.supplier)!.name,
          due: x.due,
        })),
    );
  if (topic === "tasks" && d.task)
    set(
      "Outstanding tasks",
      "நிலுவைப் பணிகள்",
      "Tasks",
      d.task
        .filter((x) => x.status === "Open")
        .map((x) => ({ id: x.id, name: x.name, due: x.due })),
    );
  if (topic === "department" && d.balance)
    set(
      "Inventory by value",
      "துறை மதிப்பு",
      "Balances × variants",
      r.departments
        .sort((a, b) => b.value - a.value)
        .map((x) => ({ name: x.name, value: inr(x.value) })),
    );
  if (topic === "overtime" && d.attendance)
    set(
      "Overtime",
      "கூடுதல் நேரம்",
      "Attendance",
      (d.employee || d.people)
        .map((e) => ({
          id: e.id,
          name: e.name,
          minutes: sum(
            d.attendance.filter(
              (a) => a.employee === e.id && String(a.day).startsWith(m),
            ),
            "overtime",
          ),
        }))
        .filter((x) => x.minutes),
      m,
    );
  if (topic === "loss" && d.variant)
    set(
      "Recorded losses",
      "சரக்கு இழப்பு",
      "Movements",
      d.variant
        .map((v) => ({
          sku: v.sku,
          units: -sum(
            d.movement.filter(
              (a) =>
                a.variant === v.id &&
                ["Missing", "Damaged"].includes(String(a.kind)),
            ),
            "delta",
          ),
        }))
        .filter((x) => x.units)
        .sort((a, b) => b.units - a.units),
      "… " + day,
    );
  if (topic === "payroll" && d.payroll)
    set(
      (ta ? "சம்பளம் " : "Payroll ") + r.metrics["Monthly payroll"],
      "சம்பளம் " + r.metrics["Monthly payroll"],
      "Payroll",
      r.payroll.map((x) => ({ id: x.id, net: inr(+x.net) })),
      m,
    );
  if (topic === "expenses" && d.expense)
    set(
      "Expenses " + r.metrics["Monthly expenses"],
      "செலவு " + r.metrics["Monthly expenses"],
      "Expenses",
      r.expenses.map((x) => ({
        id: x.id,
        name: x.name,
        amount: inr(+x.amount),
      })),
      m,
    );
  if (!demo)
    await db.conversation.createMany({
      data: [
        {
          branch: u.branch,
          account: u.id,
          question,
          topic: topic || "unknown",
        },
      ],
    });
  return {
    provider,
    title:
      title || (ta ? "தகவல் கிடைக்கவில்லை" : "Unavailable or outside your access"),
    source,
    range,
    rows,
  };
}
