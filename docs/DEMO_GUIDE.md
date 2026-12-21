# Presentation walkthrough
Open http://127.0.0.1:3000. Select manager and read DEMO_PASSWORD from the private .env file. For admin, owner, hr, inventory, finance and employee use DEMO_<UPPERCASE_LOGIN>_PASSWORD. Switch accounts from the initials menu by signing out. Use only fictional records.

1. Show Store overview and the management report. Refresh after writes from another account.
2. Under Inventory & supply create a product and a variant. Use a rack location. Open Purchase orders and enter a supplier, due date, variant and units. Approve it. Find the line in Delivery tracking. In Goods receipts enter part of the order and approve the new receipt. Show Movements and Stock levels.
3. Under People & time add a staff member and assign a duty roster date. Save attendance. Approve the pending leave request. Add a salary structure for new staff before generating payroll. The fictional policy uses a 30-day basic salary divisor, half loss for half days, paid approved leave, hourly overtime and fixed optional deductions. Unrecorded days incur no deduction. Enter zero for unused adjustments. Review the salary slip before approving. Print to PDF through the browser.
4. Submit an expense. Assign a task to employee #7, sign in as employee to complete it, then verify as manager. Review the audit log in Operations.
5. Ask ABLE AI about absent employees and delayed deliveries. The store name is fictional demonstration context with no affiliation.

CSV import requires raw headers and reference IDs. Product columns are name,category,department. Variant columns are product,sku,barcode,size,colour,cost,minimum,location. Movement columns are variant,kind,units,reference. Use In, Out, Count or Return. Exported tables use presentation formatting and need conversion before reimport.