# FieldPro Web Application (`apps/web`)

Next.js (App Router), React 19, TypeScript, Tailwind CSS v4, and PWA foundation for FieldPro.

## Local Development

```bash
pnpm --filter @fieldpro/web dev
pnpm --filter @fieldpro/web typecheck
pnpm --filter @fieldpro/web build
```

## Architecture Highlights
- **Shared Packages**: Consumes `@fieldpro/shared-models`, `@fieldpro/validation`, and `@fieldpro/business-rules` directly from the `pnpm` workspace.
- **Standalone Build**: Configured with `output: 'standalone'` for containerized Google Cloud Run deployments.
- **Localization & Geo Pricing**: `RegionProvider` (`src/lib/region.tsx`) auto-detects India (`INR ₹`) vs. United States (`USD $`) and supports English (`en`) and Tamil (`ta`) UI switching.
- **Complete Route Coverage**: All 18 SaaS routes plus legal pages (`/privacy`, `/terms`), PWA manifest (`/manifest.webmanifest`), and Platform Owner Admin console (`/admin`).
