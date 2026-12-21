// Shared form definitions. ! marks monetary fields in rupees, @ a relation.
export const modules: Record<string, string> = {
  product: "stock|Products|name category@category department@department",
  variant:
    "stock|Variants|product@product sku barcode size colour cost! minimum# location",
  balance: "stock|Stock levels|",
  movement:
    "stock|Movements|variant@variant kind:In,Out,Count,Return units# reference",
  incident:
    "stock|Loss incidents|variant@variant kind:Damaged,Missing units# reason",
  supplier: "stock|Suppliers|name contact",
  requisition: "stock|Requisitions|variant@variant units# reason",
  purchase:
    "stock|Purchase orders|supplier@supplier due~ variant@variant units#",
  line: "stock|Delivery tracking|",
  receipt: "stock|Goods receipts|line@line units#",
  category: "stock|Categories|name",
  department: "stock|Departments|name",
  employee:
    "staff|Employees|name department@department designation@designation phone emergency joined~ employment manager photo? documents? status:Active,Inactive entitlement#",
  designation: "staff|Designations|name",
  attendance:
    "staff|Attendance|employee@employee day~ arrival* departure* status:Present,Absent,Half-day,Off",
  correction: "staff|Corrections|employee@employee day~ arrival* departure*",
  shift: "staff|Shifts|name starts* ends*",
  roster: "staff|Duty roster|employee@employee day~ shift@shift",
  absence: "staff|Leave requests|employee@employee day~ reason",
  holiday: "staff|Holidays|name day~",
  salary:
    "pay|Salary structures|employee@employee basic! housing! travel! food! extra! overtime! statutory!",
  payroll: "pay|Payroll|month% bonus! incentive! advance! deductions!",
  expense:
    "expenses|Expenses|name category:Rent,Electricity,Internet,Transportation,Cleaning,Security,Repairs,Maintenance,Staff-welfare,Office-supplies,Miscellaneous amount! day~ document?",
  customer: "ops|Customers|name contact",
  complaint:
    "ops|Service desk|customer@customer kind:Complaint,Feedback,Enquiry,Service details rating# followup~",
  asset: "ops|Assets|name employee@employee warranty~ service~",
  maintenance: "ops|Repairs|asset@asset day~ details",
  task: "ops|Tasks|name employee@employee due~ priority:Normal,High,Urgent",
  notification: "ops|Notifications|name day~",
  approval: "ops|Approvals|",
  audit: "ops|Audit log|",
};
export const groups: Record<string, string> = {
  stock: "Inventory & supply",
  staff: "People & time",
  pay: "Payroll",
  expenses: "Expenses",
  ops: "Operations",
};
export const self = [
  "attendance",
  "absence",
  "payroll",
  "task",
  "roster",
  "correction",
];
export const editable = [
  "product",
  "employee",
  "salary",
  "variant",
  "supplier",
  "customer",
  "asset",
  "task",
];
export const money =
  "basic housing travel food extra statutory allowances bonus incentive advance deductions loss net cost amount gross".split(
    " ",
  );
export function fields(t: string) {
  return modules[t]
    .split("|")[2]
    .split(" ")
    .filter(Boolean)
    .map((spec) => {
      const [name, options] = spec.split(":");
      return {
        name: name.split(/[^a-z]/)[0],
        ref: name.split("@")[1],
        options: options?.split(","),
        type: spec.slice(-1),
      };
    });
}
export const inr = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export type Row = Record<string, string | number>;
export type Data = Record<string, Row[]>;
