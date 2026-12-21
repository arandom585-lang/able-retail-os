import { Data, Row, modules } from "./catalog";
export function today() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
}
export function seed(day: string) {
  const d: Data = Object.fromEntries(Object.keys(modules).map((t) => [t, []]));
  const date = (offset: number) =>
    new Date(Date.parse(day) + 86400000 * offset).toISOString().slice(0, 10);
  const add = (t: string, v: Row) => d[t].push({ id: d[t].length + 1, ...v });
  const names = (t: string, items: string[]) =>
    items.forEach((name) => add(t, { name }));
  names("department", [
    "Men",
    "Women",
    "Kids",
    "Footwear",
    "Accessories",
    "Beauty",
  ]);
  names("category", [
    "Shirts",
    "Tops",
    "T-shirts",
    "Sneakers",
    "Bags",
    "Cosmetics",
  ]);
  names("designation", [
    "Store Manager",
    "Assistant Store Manager",
    "Floor Manager",
    "HR Executive",
    "Inventory Executive",
    "Warehouse Staff",
    "Sales Associate",
    "Security Staff",
    "Housekeeping Staff",
  ]);
  for (const [name, starts, ends] of [
    ["Morning", "08:00", "16:00"],
    ["Evening", "13:00", "21:00"],
    ["General", "10:00", "18:00"],
    ["Weekly off", "00:00", "00:00"],
  ])
    add("shift", { name, starts, ends });
  for (let i = 1; i <= 42; i++) {
    const name =
      "Arun Meena Hari Anitha Kavin Nila Siva Priya Ajay Divya Ravi Leela Devi Bala".split(
        " ",
      )[(i - 1) % 14] +
      " " +
      "KSM"[Math.floor((i - 1) / 14)];
    add("employee", {
      name,
      department: 1 + (i % 6),
      designation: i <= 9 ? i : 7,
      phone: "EXT-" + (100 + i),
      emergency: "EXT-100",
      joined: "2025-04-01",
      employment: "Full time",
      manager: i === 1 ? "Owner" : "Arun K",
      photo: "",
      documents: "",
      status: "Active",
      entitlement: 18,
      remaining: i === 3 ? 17 : 18,
    });
    add("salary", {
      employee: i,
      basic: 1500000 + (43 - i) * 25000,
      housing: 300000,
      travel: 100000,
      food: 80000,
      extra: 0,
      overtime: 12000,
      statutory: 0,
    });
    for (let j = 0; j < 7; j++)
      add("roster", { employee: i, day: date(j), shift: 3 });
    for (let j = 89; j >= 0; j--) {
      const status =
        !j && i === 3
          ? "Leave"
          : (i + j) % (14 + (j % 6)) === 0
            ? "Absent"
            : j && (i + j) % 7 === 0
              ? "Off"
              : "Present";
      const on = status === "Present",
        ot = on && i % 8 === 0;
      add("attendance", {
        employee: i,
        day: date(-j),
        arrival: on ? "10:00" : "",
        departure: on ? (ot ? "19:00" : "18:00") : "",
        status,
        late: 0,
        early: 0,
        overtime: ot ? 60 : 0,
        hours: on ? (ot ? 9 : 8) : 0,
      });
    }
  }
  add("absence", { employee: 3, day, reason: "Personal", status: "Approved" });
  add("absence", {
    employee: 8,
    day: date(3),
    reason: "Family event",
    status: "Pending",
  });
  for (let i = 0; i < 150; i++) {
    add("product", {
      name:
        ["Classic", "Studio", "Everyday", "Essential", "Urban"][
          Math.floor(i / 6) % 5
        ] +
        " " +
        [
          "Oxford shirt",
          "Ribbed top",
          "Graphic tee",
          "Court shoe",
          "Canvas tote",
          "Lip tint",
        ][i % 6] +
        " " +
        (1 + Math.floor(i / 30)),
      category: 1 + (i % 6),
      department: 1 + (i % 6),
    });
    for (let j = 0; j < 4; j++) {
      const id = 4 * i + j + 1,
        quantity =
          id % 67 === 0
            ? 0
            : id % 17 === 0
              ? 3
              : 10 + ((id * 17) % (21 + ((i + 1) % 5)));
      add("variant", {
        product: i + 1,
        sku: "ABL-" + (1000 + id),
        barcode: "89000000" + (1000 + id),
        size:
          i % 6 >= 4
            ? "OS"
            : i % 6 === 3
              ? String(38 + j)
              : ["S", "M", "L", "XL"][j],
        colour: ["Black", "Sand", "Rose", "Navy"][j],
        cost: (120 + ((id * 37) % 780)) * 100,
        minimum: 5,
      });
      add("balance", {
        variant: id,
        location: "Rack " + (1 + (id % 32)),
        quantity,
      });
      add("movement", {
        variant: id,
        kind: "In",
        delta: quantity + 5,
        day: date(-30 + (id % 16)),
        reference: id > 15 && id <= 30 ? "Receipt line " + id : "Opening",
      });
      add("movement", {
        variant: id,
        kind: id % 43 === 0 ? "Damaged" : id % 79 === 0 ? "Missing" : "Out",
        delta: -5,
        day: date(-((Math.floor(Math.sqrt(id / 600) * 13.99) + (id % 3)) % 14)),
        reference: "Count",
      });
    }
  }
  "Cedar Delta Elm Forest Globe Harbour Indigo Jade Kite Loom"
    .split(" ")
    .forEach((n, i) =>
      add("supplier", {
        name: n + " Supply",
        contact: "vendor" + i + "@example.invalid",
      }),
    );
  for (let i = 1; i <= 30; i++) {
    const units = Number(d.balance[i - 1].quantity) + 5;
    add("purchase", {
      supplier: 1 + (i % 10),
      due: date(10 - i),
      status: i <= 6 ? "Pending" : i <= 15 ? "Approved" : "Delivered",
    });
    add("line", {
      purchase: i,
      variant: i,
      units,
      received: i > 15 ? units : 0,
    });
    if (i > 15) add("receipt", { line: i, units, status: "Approved" });
    add("customer", {
      name: "Guest " + i,
      contact: "guest" + i + "@example.invalid",
    });
    add("complaint", {
      customer: i,
      kind: "Feedback",
      details: i % 3 ? "Helpful floor staff" : "More sizes requested",
      rating: 3 + (i % 3),
      followup: date(2),
      status: "Open",
    });
  }
  for (let i = 1; i <= 50; i++) {
    add("expense", {
      name: "Store " + i,
      category: ["Rent", "Security", "Electricity", "Cleaning", "Repairs"][
        i % 5
      ],
      amount: (1500 + ((i * 653) % 15000)) * 100,
      day: date(3 - i * 3),
      document: "",
      status: i < 4 ? "Pending" : "Paid",
    });
    if (i <= 25)
      add("asset", {
        name: ["Computer", "CCTV", "Scanner", "AC", "Router"][i % 5] + " " + i,
        employee: i,
        warranty: date(365),
        service: date(i),
      });
    if (i <= 40)
      add("task", {
        name: [
          "Opening checklist",
          "Restock shelves",
          "Verify counts",
          "Clean fitting rooms",
          "Closing checklist",
          "Window display",
        ][i % 6],
        employee: i,
        due: date(i % 5),
        priority: i % 3 ? "Normal" : "High",
        status: i % 4 ? "Open" : "Completed",
      });
  }
  add("notification", { name: "Review weekly floor coverage", day });
  add("notification", { name: "Schedule cycle count", day });
  add("audit", {
    account: 1,
    action: "Initialized fictional workspace",
    created: day,
  });
  for (const rows of Object.values(d)) rows.reverse();
  return d;
}
