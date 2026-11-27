# Clinic Pharmacy Admin — Frontend Design

Date: 2026-11-27 · Source: `~/Downloads/feature_list_clinic.xlsx` (Feature List + 14 table schemas)

## Intent

A Lao-language admin panel for a small clinic that dispenses its own drugs. Doctors write digital
prescriptions with complete dosing, dispensers confirm each drug by barcode and print Lao labels,
and the owner sees real lot-based profit, slow movers and money lost to expiry. This round is
**frontend only**; the backend does not exist yet.

## Goals

- All 7 modules from the feature list (1.1–7.4), wired to a typed API layer.
- A working fake backend (MSW) so the app is fully usable and demoable with no server.
- Swapping to a real API later = disable MSW + set `VITE_API_URL`. No screen changes.

## Non-goals

- Real backend, real auth security, scheduled server backups.
- Patient medical records beyond the `patients` table (no visit history, diagnosis).
- POS/over-the-counter sales: the schema has no sales table, drugs leave stock only via prescriptions,
  adjustments, expiry and damage.

## Anti-goals

- A prescription saved with incomplete dosing (1.1 hard rule).
- A wrong drug or strength dispensed without a loud warning (1.2).
- A generic AI-looking dashboard (purple gradients, emoji, glow): see Design direction.

## Approaches considered

- **A. MSW as a stateful fake backend (chosen).** Handlers own the domain logic (FEFO lot allocation,
  stock movements, activity logs, report aggregation) over an in-memory DB persisted to localStorage.
  The frontend only talks HTTP. Chosen because the logic lands where the real backend will own it.
- B. MSW returns static fixtures, logic in the client. Faster now, but the logic must be torn out later.
- C. Zustand as data store, no MSW. Contradicts the requested stack (TanStack Query + MSW).

## Stack (decided by user)

React + TypeScript + Vite, Tailwind CSS, Zod, Zustand · shadcn/ui (Radix), lucide-react ·
React Hook Form + zodResolver · TanStack Query + axios · TanStack Table · React Router with role
guards · Recharts · dayjs, i18next, Noto Sans Lao · html5-qrcode (camera) / USB scanner as keyboard ·
react-to-print · SheetJS (xlsx) · pnpm, ESLint + Prettier, Vitest + Testing Library, MSW.

Builder's call: project lives in existing `Admin-panel/` (currently a blank Vite template); replace
npm/oxlint with pnpm/ESLint+Prettier.

## Data model

Exactly the 14 tables from the Excel: roles, users, clinic_settings, categories, units, drugs,
suppliers, purchases, drug_lots, patients, prescriptions, prescription_items, stock_movements,
activity_logs. Each gets a Zod schema in `src/schemas/` (snake_case fields kept as in the sheet so
the API contract matches). Additions, marked as builder calls:

- `clinic_settings.low_stock_alert_enabled` not needed: per-drug `drugs.min_stock` covers 7.2.
- `total_qty = ceil(dose_qty × times_per_day × days)` (INT column, decimal dose).
- One `prescription_items.lot_id` per row: if one lot cannot cover `total_qty`, the dispense
  screen splits the item into extra rows per lot (FEFO), so the schema stays unchanged.

## Fake backend (MSW)

- `src/mocks/db.ts`: typed in-memory tables, seed data (realistic Lao drug names, 3 users — one per
  role, ~40 drugs, lots with mixed expiry, ~3 months of prescriptions so analytics have data),
  persisted to localStorage, `resetDb()` for tests.
- REST under `/api`: CRUD for master data/users/roles/patients/suppliers; `POST /auth/login`,
  `/auth/me`, `/auth/change-password`, `/users/:id/reset-password`; `POST /purchases` (creates lots
  + `in` movements); `POST /prescriptions`, `POST /prescriptions/:id/scan` (barcode → match/mismatch),
  `POST /prescriptions/:id/dispense` (FEFO, `out` movements, decrement `qty_remaining`);
  `POST /stock/adjust` (adjust/expired/damaged); `GET /reports/*`; `GET /activity-logs`;
  `GET /backup` / `POST /restore`; `POST /import/drugs`.
- Auth: login returns a fake token (`user id` encoded); handlers resolve the user from the
  `Authorization` header and enforce role permissions (403).
- Every mutating handler writes an `activity_logs` row with before/after detail.

## Modules → screens

| # | Screen | Role |
|---|--------|------|
| 1.1 | Prescriptions list + New prescription (patient picker/quick-add, drug search, dosing fields all required, live label preview) | doctor, admin |
| 1.2 | Dispense queue + Dispense screen: scan input always focused (USB scanner = keyboard + Enter), optional camera (html5-qrcode); mismatch → red blocking alert + sound; all items scanned → Confirm | dispenser, admin |
| 1.3 | Label print (react-to-print), 1 label per item: clinic name/logo/phone, patient, drug + strength, Lao dosing sentence, meal timing, qty, lot + expiry, note | dispenser, admin |
| 2.1 | Receive stock (purchase with N lot rows) + Lots list | dispenser, admin |
| 2.2 | Expiry alerts (within `expiry_alert_days`, expired), + Low stock; header bell count | all |
| 2.3 | Reorder suggestions: avg daily usage (last 30/60/90 days), days of cover, suggested qty = usage × (lead days + cover target) − on hand | admin, dispenser |
| 3.1–3.4 | Analytics: lot-based profit (revenue − lot cost) over time; best sellers & dead stock (no out-movement in N days); loss report (expired + damaged value per month); purchase cost history per drug & per supplier | admin |
| 4.x | Login, auto-logout after 30 min idle, change password, Profile | all |
| 5.x | Users (create/edit/deactivate/reset password), Roles & permission matrix | admin |
| 6.x | Drugs, Categories & Units, Suppliers, Excel import (template download, preview + row validation, commit) | admin (doctor: read drugs) |
| 7.x | Clinic info (logo upload as data URL), alert settings, Activity log (filter by user/table/date), Backup (download JSON) / Restore | admin |
| — | Dashboard: 4 stat cards (today's prescriptions, pending dispense, near-expiry lots, low-stock drugs), profit chart, expiring-soon list | all (figures by role) |

Permissions are string keys (`prescriptions.write`, `dispense`, `stock.receive`, `reports.view`,
`users.manage`, …) stored in `roles.permissions` JSON; route guard + nav filter read them. Admin can
edit the matrix.

## Design direction (unslop)

- Product: drug management for a clinic. Doctors prescribe, dispensers scan and label, owner tracks profit and loss
- Character: exact, calm, a little warm
- World: the dispensing room. Pill envelopes, labels, prescriptions, lot numbers printed on boxes
- Moments: (1) the live label preview rendered as a real pill envelope; (2) the lot-based profit chart
- Signature: lot/expiry chip in mono with a status dot (ok / near / expired), used wherever a lot appears

Tokens: graphite neutral ramp (light default, dark supported), one accent `#15803D` (pharmacy green)
for primary action, selection and key figure; semantic red/amber/green only for meaning. Noto Sans
Lao + Noto Sans for UI, IBM Plex Mono for lots, barcodes, figures (tabular). Weights 400/500.
lucide 16px stroke 1.5. 4px grid, dense app layout (sidebar 248, rows 36). Radius 8 controls,
12 cards. No gradients, glows, emoji, uppercase tracked labels. Motion 120–200ms one easing curve.
Currency: `₭` with thousands separators, no decimals in UI.

## i18n

i18next, `lo` default, `en` secondary, toggle in top bar; dayjs locale follows. Labels in Lao use
proper wording from the Excel.

## Testing

Vitest + Testing Library + MSW (same handlers, `resetDb` per test). Priority: pure domain logic
(FEFO allocation, total_qty, reorder formula, profit/loss aggregation, label sentence), prescription
form validation, scan mismatch flow, route guards.

## Left to the builder

Exact seed content, component breakdown, page-level layout details within the direction above,
query-key structure, file layout.
