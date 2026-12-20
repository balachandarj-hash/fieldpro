# FieldPro Official Product Help Knowledge Base

> Grounding source for the FieldPro AI Support Assistant. The assistant must answer strictly from these documented features and escalate billing disputes, refunds, security incidents, account ownership disputes, or unresolved technical bugs to human support.

## KB-01: Creating and Managing Customers
- Open **Customers** from the left sidebar (Web) or bottom navigation (Android).
- Click **Add Customer** (Business Owner or Business Admin role required).
- Enter customer name, phone, residential/commercial type, street address, city, state, postal code, and optional primary HVAC/AC unit details (type, brand, capacity).
- Existing customers can be searched by name, phone, or city, and soft-archived without losing historical jobs or invoices.
- **Free Plan Limit**: Up to 25 active customers. Pro removes this cap (subject to fair-use policy).

## KB-02: Creating, Assigning, and Updating Service Jobs
- Open **Service Jobs** and click **Create Job**.
- Select an existing customer, enter the job title, service category (`Repair`, `Installation`, `Preventive Maintenance`, `Gas Refill`, `AMC Service`), priority, scheduled time, and optional assigned technician.
- Jobs progress cleanly through `Scheduled -> En Route -> In Progress -> Completed`.
- Technicians see only their assigned jobs, can check off field checklists, and can attach up to 5 **Before** and 5 **After** compressed service photos (max 5 MB JPEG/PNG/WebP). Technicians cannot cancel or reopen completed jobs.
- **Free Plan Limit**: Up to 30 service jobs per month.

## KB-03: Generating PDF Quotations and Converting to Invoices
- Open **Quotations** and click **New Quotation**.
- Select a customer, add up to 10 itemized line items, optional discount, and validity days.
- FieldPro automatically calculates **India GST (CGST/SGST or IGST)** for INR businesses or **US Sales Tax** for USD businesses using minor-unit integer precision.
- Click **PDF** to download a branded A4 quotation PDF. Once approved by the customer, click **Approve** and then **Convert to Invoice** to create a linked invoice in one click.
- **Free Plan Limit**: Up to 10 quotations per month.

## KB-04: Invoices and Recording Customer Payments
- Open **Invoices** to view converted invoices or click **New Invoice** for a quick tax invoice.
- Click **PDF** to download an A4 tax invoice PDF (Pro unlocks custom business footer notes).
- Click **Record Payment** on any unpaid invoice to log `UPI`, `Cash`, `Bank Transfer`, `Card`, `Check`, or `Other` payments. FieldPro updates the balance due and transitions status to `Partially Paid` or `Paid` automatically.
- Export your full payment ledger to CSV from the **Payments** screen.
- **Free Plan Limit**: Up to 10 invoices per month.

## KB-05: Managing Subscriptions and Billing (India, USA & Android)
- Open **Subscription** (Business Owner only) to check active plan entitlements and billing event history.
- **India Web**: Upgrades use **Razorpay** (`₹299/month` or `₹2,990/year` launch default).
- **USA Web**: Upgrades use **Stripe Checkout** (`$9.99/month` or `$99.90/year` launch default) with self-service Stripe Billing Portal.
- **Android App**: In-app upgrades use **Google Play Billing** (`fieldpro_pro_monthly` / `fieldpro_pro_annual`).
- One active Pro subscription unlocks Pro features simultaneously across both Web and Android.
- Downgrading to Free never deletes historical customers, jobs, quotations, or invoices.

## KB-06: Using Business Reports and Settings
- Open **Reports** to track live Collected Revenue, Outstanding Balances, Jobs Completed, Quotation Conversion Rate, and Jobs by Service Category.
- Open **Business Settings** to update business name, contact email/phone, GSTIN/Tax ID, default tax rate (%), quotation/invoice prefixes, payment terms, and Pro PDF footer notes.

## KB-07: Troubleshooting Offline Sync, Notifications, and Sign-In
- **Android Offline Mode**: Before/after job photos captured without signal are queued safely in the Offline Sync Queue (`Notifications & Reminders -> Offline Cloud Sync Queue`) and flush idempotently when connectivity returns.
- **Notifications & Reminders**: Schedule service follow-ups and AMC renewal reminders from `/notifications`. Mark unread alerts as read in one tap.
- **Google Sign-In Popup Blocked**: If using an embedded preview or strict popup blocker, click **Open in Browser to Sign In**.
- **Email Verification**: Email/password registrations require clicking the verification link before provisioning a business workspace.
