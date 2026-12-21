import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";
const db = new PrismaClient();
const pw = process.env.DEMO_PASSWORD;
if (!pw || pw.length < 12 || pw.startsWith("replace"))
  throw Error("Set private demo password");
const grants = {
  admin: ["Super Admin", "all"],
  owner: ["Owner", "all"],
  manager: ["Store Manager", "all"],
  hr: ["HR Manager", "staff", "pay"],
  inventory: ["Inventory Manager", "stock"],
  finance: ["Finance Manager", "pay", "expenses"],
  employee: ["Employee", "own"],
};
await db.$transaction(
  async (tx) => {
    if (await tx.organization.count())
      throw Error("Seed requires fresh database");
    for (const statement of `
set local timezone='Asia/Kolkata';
insert into organization(name) values('Able Fictional Retail');
insert into branch(organization,name) values(1,'Zudio Nagercoil Demo');
insert into department(branch,name) select 1,unnest(array['Men','Women','Kids','Footwear','Accessories','Beauty']);
insert into designation(branch,name) select 1,unnest(array['Store Manager','Assistant Store Manager','Floor Manager','HR Executive','Inventory Executive','Warehouse Staff','Sales Associate','Security Staff','Housekeeping Staff']);
insert into category(branch,name) select 1,unnest(array['Shirts','Tops','T-shirts','Sneakers','Bags','Cosmetics']);
insert into shift(branch,name,starts,ends) values(1,'Morning','08:00','16:00'),(1,'Evening','13:00','21:00'),(1,'General','10:00','18:00'),(1,'Weekly off','00:00','00:00');
insert into employee(branch,name,department,designation,phone,joined) select 1,(array['Arun','Meena','Hari','Anitha','Kavin','Nila','Siva','Priya','Ajay','Divya','Ravi','Leela','Devi','Bala'])[1+(i-1)%14]||' '||(array['K','S','M'])[1+(i-1)/14],1+(i*7%13)%6,least(i,case when i<10 then i else 7 end),'EXT-'||(100+i),'2025-04-01' from generate_series(1,42)i;
insert into salary(branch,employee,basic,housing,travel,food,extra,overtime,statutory) select 1,id,1500000+(43-id)*25000,300000,100000,80000,0,12000,0 from employee;
insert into roster(branch,employee,day,shift) select 1,id,(current_date+i)::text,3 from employee cross join generate_series(0,6)i;
insert into absence(branch,employee,day,reason,status) values(1,3,current_date::text,'Personal','Approved'),(1,8,(current_date+3)::text,'Family event','Pending');
insert into attendance(branch,employee,day,arrival,departure,status,overtime) select 1,id,(current_date-i)::text,case when s='Present' then '10:00' else '' end,case when s='Present' then case when id%8=0 then '19:00' else '18:00' end else '' end,s,case when id%8=0 and s='Present' then 60 else 0 end from employee cross join generate_series(0,89)i cross join lateral(select case when id=3 and i=0 then 'Leave' when (id+i)% (14+i%6)=0 then 'Absent' when i>0 and (id+i)%7=0 then 'Off' else 'Present' end s)x;
insert into period(branch,month) select 1,to_char(current_date-i*interval '1 month','YYYY-MM') from generate_series(0,2)i;
insert into payroll(branch,period,employee,basic,allowances,overtime,statutory,loss,net,status) select 1,p.id,s.employee,basic,480000,0,0,0,basic+480000,case when p.id=1 then 'Review' else 'Paid' end from salary s cross join period p;
insert into product(branch,name,department,category) select 1,(array['Classic','Studio','Everyday','Essential','Urban'])[1+((i-1)/6)%5]||' '||(array['Oxford shirt','Ribbed top','Graphic tee','Court shoe','Canvas tote','Lip tint'])[1+(i-1)%6]||' '||(1+(i-1)/30),1+(i-1)%6,1+(i-1)%6 from generate_series(1,150)i;
insert into variant(branch,product,sku,barcode,size,colour,cost,minimum) select 1,1+(i-1)/4,'ABL-'||(1000+i),'89000000'||(1000+i),case when ((i-1)/4)%6>=4 then 'OS' when ((i-1)/4)%6=3 then (38+i%4)::text else (array['S','M','L','XL'])[1+i%4] end,(array['Black','Sand','Rose','Navy'])[1+i%4],(120+i*37%780)*100,5 from generate_series(1,600)i;
insert into balance(branch,variant,location,quantity) select 1,id,'Rack '||(1+id%32),case when id%67=0 then 0 when id%17=0 then 3 else 10+(id*17% (21+product%5)) end from variant;
insert into movement(branch,variant,kind,delta,day,reference) select 1,id,'In',quantity+5,(current_date-30+id%16)::text,'Opening' from balance;
insert into movement(branch,variant,kind,delta,day,reference) select 1,id,case when id%43=0 then 'Damaged' when id%79=0 then 'Missing' else 'Out' end,-5,(current_date-(floor(sqrt(id/600.0)*13.99)::int+id%3)%14)::text,'Count' from balance;
insert into supplier(branch,name,contact) select 1,(array['Cedar','Delta','Elm','Forest','Globe','Harbour','Indigo','Jade','Kite','Loom'])[i]||' Supply','vendor'||i||'@example.invalid' from generate_series(1,10)i;
insert into purchase(branch,supplier,due,status) select 1,1+i%10,(current_date+10-i)::text,case when i<=6 then 'Pending' when i<=15 then 'Approved' else 'Delivered' end from generate_series(1,30)i;
insert into line(branch,purchase,variant,units,received) select 1,id,id,(select quantity+5 from balance where variant=p.id),case when id>15 then (select quantity+5 from balance where variant=p.id) else 0 end from purchase p;
insert into receipt(branch,line,units,status) select 1,id,received,'Approved' from line where received>0;
update movement set reference='Receipt line '||variant where variant between 16 and 30 and kind='In';
insert into expense(branch,name,category,amount,day,status) select 1,'Store '||i,(array['Rent','Security','Power','Cleaning','Repairs'])[1+i%5],(1500+i*653%15000)*100,(current_date-i*3+3)::text,case when i<4 then 'Pending' else 'Paid' end from generate_series(1,50)i;
insert into customer(branch,name,contact) select 1,'Guest '||i,'guest'||i||'@example.invalid' from generate_series(1,30)i;
insert into complaint(branch,customer,kind,details,rating,followup) select 1,id,'Feedback',case when id%3=0 then 'More sizes requested' else 'Helpful floor staff' end,3+id%3,(current_date+2)::text from customer;
insert into asset(branch,name,employee,warranty,service) select 1,(array['Computer','CCTV','Scanner','AC','Router'])[1+i%5]||' '||i,i,(current_date+365)::text,(current_date+i)::text from generate_series(1,25)i;
insert into task(branch,name,employee,due,priority,status) select 1,(array['Opening checklist','Restock shelves','Verify counts','Clean fitting rooms','Closing checklist','Window display'])[1+i%6],i,(current_date+i%5)::text,case when i%3=0 then 'High' else 'Normal' end,case when i%4=0 then 'Completed' else 'Open' end from generate_series(1,40)i;
insert into notification(branch,name,day) values(1,'Review weekly floor coverage',current_date::text),(1,'Schedule cycle count',current_date::text)
`.split(";"))
      await tx.$executeRawUnsafe(statement);
    for (const [login, [role, ...caps]] of Object.entries(grants)) {
      await tx.roles.create({ data: { name: role } });
      await tx.permission.createMany({
        data: caps.map((capability) => ({ role, capability })),
      });
      const secret =
        login === "manager"
          ? pw
          : process.env["DEMO_" + login.toUpperCase() + "_PASSWORD"];
      if (!secret || secret.length < 12 || secret.startsWith("replace"))
        throw Error("Configure role credentials");
      const salt = randomBytes(16).toString("hex");
      await tx.account.createMany({
        data: [
          {
            branch: 1,
            login,
            password: salt + ":" + scryptSync(secret, salt, 64).toString("hex"),
            role,
            employee: login === "employee" ? 7 : 1,
          },
        ],
      });
    }
    await tx.audit.createMany({
      data: [
        { account: 1, branch: 1, action: "Imported fictional opening records" },
      ],
    });
  },
  { timeout: 60000 },
);
await db.$disconnect();
