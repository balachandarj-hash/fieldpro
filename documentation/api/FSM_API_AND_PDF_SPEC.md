# FieldPro — Core FSM Operations & PDF Specification (Phase 4)

## 1. Multi-Tenant Firestore Operations (`apps/web/src/lib/fsm-service.ts`)

All queries filter strictly on `businessId == activeBusiness.businessId` (and `assignedTechnicianUid == user.uid` for technicians on `jobs`) to align 1:1 with [`firestore.rules`](../../firestore.rules).

| Module | Collection | Key Operations | Rules / Business Invariants |
| :--- | :--- | :--- | :--- |
| **Customers** | `customers/{customerId}` | `subscribeCustomers`, `createCustomer`, `archiveCustomer` | Enforces Free quota (`25`), equipment profiles (`<= 5`), soft-archive only (`isArchived: true`) |
| **Technicians** | `technicians/{technicianId}` | `subscribeTechnicians`, `addTechnicianProfile`, `updateTechnicianAvailability` | Enforces `maxTechnicians` seat limit (`1` on Free, `10` on Pro), skills (`<= 8`) |
| **Service Jobs** | `jobs/{jobId}` | `subscribeJobs`, `createServiceJob`, `transitionJobStatus`, `toggleJobChecklistItem` | Verifies customer & technician belong to `businessId`, deterministic transitions (`canTransitionJobStatus`), technician non-cancel/non-reopen guard |
| **Quotations** | `quotations/{quotationId}` | `subscribeQuotations`, `createQuotation`, `updateQuotationStatus`, `convertQuotationToInvoice` | Minor-unit integer GST (`CGST`/`SGST`/`IGST`) & US Sales Tax (`calculateDocumentTotals`), atomic 1-click Quote → Invoice batch |
| **Invoices** | `invoices/{invoiceId}` | `subscribeInvoices`, `createInvoice` | Linked `customerId` & optional `quotationId`/`jobId`, live balance tracking (`amountDueMinor`) |
| **Payments** | `payments/{paymentId}` | `subscribePayments`, `recordInvoicePayment` | Atomic `writeBatch` creating immutable payment + updating invoice `amountPaidMinor`, `amountDueMinor`, and `status` (`partially_paid` / `paid`) |
| **Reports** | `jobs`, `quotations`, `invoices`, `payments` | Real-time KPI aggregations | Collected revenue, unpaid receivables, job completion rate, quote conversion rate, category breakdown |
| **Business Settings** | `businesses/{businessId}` | `updateBusinessSettings` | Updates safe mutable fields only (`name`, `email`, `phone`, `taxSettings`, `documentSettings`); never mutates `entitlements`, `usage`, `country`, or `currency` |

---

## 2. Cross-Platform Branded PDF Generation

- **Web (`apps/web/src/lib/pdf-generator.ts`)**: Generates A4 PDF quotations and invoices via `jspdf` using exact minor-unit totals and tax breakdown (`CGST`+`SGST` for India, `Sales Tax` for USA). Custom footer notes activate automatically when `business.entitlements.customBranding == true`.
- **Android (`apps/mobile/lib/features/fsm/pdf_document_builder.dart`)**: Generates matching A4 PDF bytes (`Uint8List`) natively in Dart using the `pdf` package, ready for offline preview and WhatsApp/Email sharing.
