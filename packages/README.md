# FieldPro Shared Packages (`packages/`)

Reusable TypeScript domain packages consumed by both `apps/web` and `backend/functions`, and mirrored in Dart inside `apps/mobile`.

| Package | Name | Purpose |
| :--- | :--- | :--- |
| `shared_models` | `@fieldpro/shared-models` | Canonical interfaces for all 15 Firestore collections, enums, and default Free/Pro plan definitions |
| `validation` | `@fieldpro/validation` | Zod input schemas for onboarding, customers, jobs, quotations, invoices, payments, and support |
| `business_rules` | `@fieldpro/business-rules` | Quota evaluation, India GST (CGST/SGST/IGST) & US Sales Tax integer calculators, state machines, currency formatters |

## Commands

```bash
pnpm build:packages
pnpm test:packages
pnpm typecheck:packages
```
