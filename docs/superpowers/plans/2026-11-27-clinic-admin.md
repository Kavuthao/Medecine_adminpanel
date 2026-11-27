# Clinic Pharmacy Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Lao-language clinic drug-management admin panel (7 modules from `feature_list_clinic.xlsx`) running fully on an MSW fake backend.

**Architecture:** Pure domain functions in `src/domain/` (tested first) are used by MSW handlers in `src/mocks/` over a typed in-memory DB persisted to localStorage. The UI talks only HTTP via axios + TanStack Query hooks in `src/api/`. Feature folders in `src/features/<module>/` hold pages and components; shared UI in `src/components/`.

**Tech Stack:** React 19 + TS + Vite 8, Tailwind v4 + shadcn/ui, Zod, Zustand, RHF, TanStack Query/Table, React Router 7, Recharts, dayjs, i18next, html5-qrcode, react-to-print, xlsx (SheetJS), pnpm, ESLint + Prettier, Vitest + Testing Library, MSW 2.

**Spec:** `docs/superpowers/specs/2026-11-27-clinic-admin-design.md`

## Global Constraints

- Working dir: `/Users/kavuthao2007/Desktop/medecine/Admin-panel`. Package manager pnpm only; remove `package-lock.json` and oxlint.
- Path alias `@/` → `src/`.
- Field names are snake_case exactly as in the Excel schemas.
- `total_qty = ceil(dose_qty × times_per_day × days)`.
- FEFO: earliest `expiry_date` with `qty_remaining > 0`, never an expired lot; one `prescription_items` row per lot.
- Default language `lo`, secondary `en`; every UI string via `t()`; dayjs locale follows.
- Currency display `₭` + thousands separators, no decimals; numbers `tabular-nums`.
- Design: graphite neutral ramp, accent `#15803D`, Noto Sans Lao + Noto Sans, IBM Plex Mono for lots/barcodes/figures, weights 400/500, lucide 16px stroke 1.5, 4px grid, sidebar 248px, rows 36px, radius 8 controls / 12 cards, no gradients/glow/emoji/uppercase tracked labels, motion 120–200ms `cubic-bezier(0.22,1,0.36,1)`, light default + dark.
- Idle auto-logout: 30 min.
- Roles: `admin` (all), `doctor` (prescriptions, patients, drugs read), `dispenser` (dispense, stock receive/adjust, alerts, reorder).
- No git commits unless the user asks (project is not a git repo).

## Review Focus

- USB scanner input while focus is in another field, or the same barcode scanned twice → scan box refocuses, an already-scanned item is not double-counted. Test in Task 11.
- Dispense when total stock across lots < `total_qty` → 409 with message, no movements written, prescription stays `pending`. Test in Task 5.
- Excel import with duplicate barcode, missing required column, non-numeric price → per-row errors shown, only valid rows committed. Test in Task 9.
- Corrupt/missing localStorage payload → DB reseeds, app does not crash. Test in Task 4.
- Deactivated user logging in, or holding an old token → 401 and redirect to login. Test in Task 5.

---

### Task 1: Tooling, styling foundation, test harness

**Files:**
- Modify: `package.json`, `vite.config.ts`, `tsconfig.app.json`, `index.html`, `src/main.tsx`, `src/index.css`
- Delete: `package-lock.json`, `.oxlintrc.json`, `src/App.css`, `src/assets/*`
- Create: `eslint.config.js`, `.prettierrc`, `components.json`, `src/lib/utils.ts` (`cn`), `src/lib/format.ts`, `src/test/setup.ts`, `src/lib/format.test.ts`

**Interfaces:**
- Produces: `cn(...classes)`, `formatKip(n: number): string` (e.g. `formatKip(12500) === "12,500 ₭"`), `formatDate(d: string | Date): string` (`DD/MM/YYYY`). Scripts `dev`, `build`, `lint`, `format`, `test`, `typecheck`.

- [ ] Step 1: `pnpm import` then remove lockfile; install all deps from Tech Stack; `shadcn init` (Tailwind v4, neutral base) and add components: button input label select textarea dialog dropdown-menu table tabs badge card sonner form checkbox switch popover command separator sheet tooltip alert skeleton.
- [ ] Step 2: Tokens in `src/index.css` as CSS vars for light and `.dark` (graphite ramp + `--primary: #15803D`), Google Fonts link in `index.html` for Noto Sans Lao, Noto Sans, IBM Plex Mono.
- [ ] Step 3: Write `format.test.ts`: `formatKip(12500)` → `"12,500 ₭"`, `formatKip(0)` → `"0 ₭"`, `formatDate("2026-03-05")` → `"05/03/2026"`. Run `pnpm test` → FAIL; implement; → PASS.
- [ ] Step 4: Run `pnpm lint && pnpm typecheck && pnpm build` → all exit 0.

### Task 2: Zod schemas

**Files:** Create `src/schemas/*.ts` (one per table + `index.ts`), `src/schemas/schemas.test.ts`

**Interfaces:**
- Produces: for each table `XSchema` and `type X = z.infer<...>`: `Role, User (no password_hash on client type: PublicUser), ClinicSettings, Category, Unit, Drug, Supplier, Purchase, DrugLot, Patient, Prescription, PrescriptionItem, StockMovement, ActivityLog`. Enums: `MealTiming = 'before'|'after'|'with'|'none'`, `PrescriptionStatus`, `MovementType = 'in'|'out'|'adjust'|'expired'|'damaged'`, `Gender = 'M'|'F'`. Input schemas: `PrescriptionItemInputSchema` (drug_id, dose_qty > 0, times_per_day int ≥1, days int ≥1, meal_timing required, note optional), `PrescriptionInputSchema` (patient_id, items min 1), `DrugInputSchema`, `PurchaseInputSchema` (supplier_id, invoice_no, purchase_date, lots: [{drug_id, lot_no, expiry_date, cost_price ≥0, qty_received ≥1}] min 1), `StockAdjustInputSchema` (lot_id, type ∈ adjust|expired|damaged, qty ≠ 0, reason required).
- Permission keys const `PERMISSIONS = ['dashboard.view','prescriptions.read','prescriptions.write','dispense','patients.manage','drugs.read','drugs.manage','stock.read','stock.receive','stock.adjust','reports.view','users.manage','settings.manage','logs.view','backup.manage'] as const`.

- [ ] Step 1: Tests: prescription item missing `meal_timing` fails; `dose_qty: 0` fails; purchase with empty lots fails; valid fixtures parse.
- [ ] Step 2: Implement; run `pnpm test src/schemas` → PASS.

### Task 3: Domain logic (pure)

**Files:** Create `src/domain/{dosing,fefo,lots,reorder,analytics,label}.ts` + `.test.ts` each.

**Interfaces:**
- `calcTotalQty(dose_qty: number, times_per_day: number, days: number): number`
- `allocateFefo(lots: DrugLot[], qty: number, today: string): {lot_id: number; qty: number}[]` — throws `InsufficientStockError` (exported) if not enough.
- `lotStatus(expiry_date: string, today: string, alertDays: number): 'ok'|'near'|'expired'`
- `reorderSuggestion(args: {onHand: number; outLastNDays: number; windowDays: number; leadDays: number; coverDays: number}): {dailyUsage: number; daysOfCover: number; suggestedQty: number}` — `suggestedQty = max(0, ceil(dailyUsage × (leadDays + coverDays) − onHand))`, `daysOfCover = Infinity` when usage 0.
- `profitByMonth(items: PrescriptionItem[] (dispensed), lots: DrugLot[], prescriptions: Prescription[]): {month: string; revenue: number; cost: number; profit: number}[]`
- `lossByMonth(movements: StockMovement[], lots: DrugLot[]): {month: string; expired: number; damaged: number}[]` (value = |qty| × cost_price)
- `topSellers(items, drugs, limit): {drug_id; qty; revenue}[]`; `deadStock(drugs, lots, movements, days, today): {drug_id; onHand; lastOut: string|null}[]`
- `buildDosageText(item, unitName, lang: 'lo'|'en'): string` e.g. lo: `"ກິນເທື່ອລະ 1 ເມັດ, ວັນລະ 3 ເທື່ອ, ຫຼັງອາຫານ, 5 ມື້"`.

- [ ] Step 1: Tests: `calcTotalQty(0.5,3,5) === 8`; `calcTotalQty(1,3,5) === 15`. FEFO: lots A(exp 2027-01, 5), B(exp 2026-12, 3), C(expired 2026-10, 50) with qty 6, today 2026-11-27 → `[{B,3},{A,3}]`; qty 20 → throws. `lotStatus` with alertDays 90: 2026-12-31 → near, 2027-06-01 → ok, 2026-11-01 → expired. Reorder: onHand 10, out 60 in 30 days, lead 7, cover 14 → dailyUsage 2, daysOfCover 5, suggestedQty 32. Profit: one item qty 10 sell 2000 from lot cost 1200 → revenue 20000, cost 12000, profit 8000 in its month. Loss: expired −5 at cost 1000 → expired 5000. Dosage text lo/en exact strings above.
- [ ] Step 2: Run → FAIL; implement; run `pnpm test src/domain` → PASS.

### Task 4: Mock DB, seed, persistence

**Files:** Create `src/mocks/db.ts`, `src/mocks/seed.ts`, `src/mocks/db.test.ts`

**Interfaces:**
- `type DbState = { roles: Role[]; users: (PublicUser & {password_hash: string})[]; clinic_settings: ClinicSettings; categories; units; drugs; suppliers; purchases; drug_lots; patients; prescriptions; prescription_items; stock_movements; activity_logs }`
- `db.get(): DbState`, `db.mutate(fn: (s: DbState) => void): void` (persists), `db.nextId(table: keyof DbState): number`, `resetDb(state?: DbState): void`, `exportDb(): DbState`, `importDb(s: unknown): void` (Zod-validated, throws on invalid). Storage key `clinic-db-v1`.
- Seed: users `admin/admin123`, `doctor/doctor123`, `pharma/pharma123` (password_hash = `"plain:"+pw`, fake), clinic Lao name/address/phone, `expiry_alert_days: 90`, 6 categories, 5 units (ເມັດ, ແຜງ, ກັບ, ຂວດ, ຫຼອດ), ~40 drugs with barcodes `885...`, 3 suppliers, ~12 purchases over last 4 months with varying cost prices, lots incl. some near-expiry and 2 expired, ~25 patients, ~150 dispensed prescriptions over 90 days with movements, a few pending. Seed generated deterministically (seeded PRNG) relative to a fixed `SEED_TODAY = '2026-11-27'` shifted to real today.

- [ ] Step 1: Tests: fresh `resetDb()` yields 3 users, every lot's `qty_remaining` equals received + Σ movements; corrupt string in `localStorage['clinic-db-v1']` → `db.get()` returns seed without throwing; `importDb({})` throws.
- [ ] Step 2: Implement; run → PASS.

### Task 5: MSW handlers

**Files:** Create `src/mocks/handlers/{auth,crud,purchases,prescriptions,stock,reports,admin}.ts`, `src/mocks/handlers/index.ts`, `src/mocks/browser.ts`, `src/mocks/server.ts`, `src/mocks/log.ts`, tests `src/mocks/handlers/*.test.ts`. Modify `src/test/setup.ts` (server listen/reset/close + `resetDb`), `src/main.tsx` (start worker when `import.meta.env.VITE_USE_MOCK !== 'false'`), run `pnpm dlx msw init public`.

**Interfaces (all under `/api`, JSON, errors `{message: string}`):**
- Auth: `POST /auth/login {username,password} → {token, user: PublicUser, permissions: string[]}` (401 bad creds or inactive); `GET /auth/me`; `POST /auth/change-password {current, next}`; `PUT /auth/profile {full_name, phone}`. Token = `mock.<userId>`; every other route 401 without valid active user, 403 without permission.
- CRUD `GET/POST/PUT/DELETE` for `categories, units, drugs, suppliers, patients, users, roles`; list routes accept `?q=`. Users `POST /users/:id/reset-password → {temp_password}`. DELETE of drugs/users = set `is_active=false`.
- `GET/PUT /settings`.
- `POST /purchases` (PurchaseInput) → creates purchase, lots, `in` movements, `total_cost`; `GET /purchases`, `GET /lots?drug_id=&status=near|expired|ok`.
- `GET /prescriptions?status=`, `GET /prescriptions/:id` (with items, patient, drugs), `POST /prescriptions` (computes total_qty, sell_price from drug, number `RX-YYYYMMDD-####`), `POST /prescriptions/:id/cancel`, `POST /prescriptions/:id/scan {barcode, item_id?} → {result:'match'|'wrong_drug'|'wrong_strength'|'not_in_prescription'|'already_scanned', item?}`, `POST /prescriptions/:id/dispense` → FEFO split per item (via `allocateFefo`), `out` movements, status `dispensed`; 409 if any item unscanned or insufficient stock (atomic: no writes).
- `POST /stock/adjust` (StockAdjustInput); `GET /stock/movements`; `GET /stock/alerts → {near: LotRow[], expired: LotRow[], low: {drug, onHand, min_stock}[]}`; `GET /stock/reorder?window=30|60|90&lead=7&cover=14`.
- Reports: `GET /reports/profit?from&to`, `/reports/top-sellers`, `/reports/dead-stock?days=60`, `/reports/loss`, `/reports/purchase-costs?drug_id=&supplier_id=`, `GET /dashboard`.
- Admin: `GET /activity-logs?user_id&table_name&from&to`, `GET /backup` (exportDb), `POST /restore`, `POST /import/drugs {rows} → {created, updated, errors:[{row, message}]}`.
- `logActivity(userId, action, table_name, record_id, detail)` in `log.ts` called by every mutation and login.

- [ ] Step 1: Tests (fetch against msw/node): login ok/bad/inactive (401); doctor `POST /purchases` → 403; create prescription missing meal_timing → 400; scan wrong barcode → `wrong_drug`, same drug other strength → `wrong_strength`; dispense insufficient → 409 and lot quantities unchanged; dispense splits across 2 lots and writes 2 items + 2 `out` movements; adjust writes movement + activity log.
- [ ] Step 2: Implement; run `pnpm test src/mocks` → PASS.

### Task 6: API client & query hooks

**Files:** Create `src/api/client.ts`, `src/api/keys.ts`, `src/api/hooks/{auth,masterData,prescriptions,stock,reports,admin}.ts`, `src/stores/auth.ts`

**Interfaces:**
- `api` axios instance (`baseURL: import.meta.env.VITE_API_URL ?? '/api'`), attaches `Authorization: Bearer <token>`; on 401 calls `useAuth.getState().logout()`.
- `useAuth` Zustand (persist key `clinic-auth`): `{token, user, permissions, login(r), logout(), can(p: Permission): boolean}`.
- Hooks named `useX` / `useCreateX` / `useUpdateX` / `useDeleteX` per resource, plus `useScan`, `useDispense`, `useAlerts`, `useReorder`, `useProfit`, etc.; mutations invalidate matching keys and toast via `sonner`.

- [ ] Step 1: Test: `useAuth.can` false for doctor on `stock.receive`; axios 401 interceptor clears auth (renderHook + msw).
- [ ] Step 2: Implement; run → PASS.

### Task 7: App shell, i18n, routing, guards, login

**Files:** Create `src/i18n/{index.ts,lo.json,en.json}`, `src/app/router.tsx`, `src/app/RequireAuth.tsx`, `src/app/RequirePermission.tsx`, `src/app/AppLayout.tsx` (sidebar + top bar: alert bell count, language toggle, theme toggle, user menu), `src/app/nav.ts`, `src/hooks/useIdleLogout.ts`, `src/stores/ui.ts` (theme, lang), `src/features/auth/LoginPage.tsx`, tests `src/app/guards.test.tsx`, `src/hooks/useIdleLogout.test.ts`. Modify `src/main.tsx`.

**Interfaces:**
- `NAV: {to, labelKey, icon, permission}[]`; routes: `/login, /, /prescriptions, /prescriptions/new, /prescriptions/:id, /dispense, /dispense/:id, /patients, /stock/receive, /stock/lots, /stock/alerts, /stock/reorder, /stock/movements, /reports, /drugs, /drugs/import, /master/categories-units, /suppliers, /users, /roles, /settings, /settings/activity, /settings/backup, /profile, /change-password`.
- `useIdleLogout(ms = 30*60_000)` resets on mousemove/keydown/click.

- [ ] Step 1: Tests: unauthenticated `/` → login; doctor at `/stock/receive` → 403 page; idle 30 min (fake timers) → logout called.
- [ ] Step 2: Implement; run → PASS. Run `pnpm dev`, log in as each role, nav shows only permitted items.

### Task 8: Shared DataTable & master data screens (6.1–6.3)

**Files:** Create `src/components/DataTable.tsx` (TanStack Table: search, sort, pagination 20, empty/loading states), `src/components/LotChip.tsx` (signature: mono lot_no + expiry + status dot), `src/components/PageHeader.tsx`, `src/components/ConfirmDialog.tsx`, `src/features/drugs/{DrugsPage,DrugFormDialog}.tsx`, `src/features/master/CategoriesUnitsPage.tsx`, `src/features/suppliers/SuppliersPage.tsx`, `src/features/patients/PatientsPage.tsx`, test `src/features/drugs/DrugFormDialog.test.tsx`

- [ ] Step 1: Test: submitting drug form with duplicate barcode shows server error under barcode field; empty name shows required error.
- [ ] Step 2: Implement; run → PASS.

### Task 9: Excel import (6.4)

**Files:** Create `src/features/drugs/import/{parseDrugSheet.ts,parseDrugSheet.test.ts,ImportPage.tsx,template.ts}`

**Interfaces:** `parseDrugSheet(rows: Record<string, unknown>[], ctx: {categories, units, existingBarcodes}): {valid: ImportRow[]; errors: {row: number; message: string}[]}`. Columns: `barcode, name, generic_name, strength, category, unit, sell_price, min_stock, lot_no, expiry_date, cost_price, qty` (lot columns optional → initial stock via a "ນຳເຂົ້າເລີ່ມຕົ້ນ" purchase). Template download via `XLSX.writeFile`.

- [ ] Step 1: Tests: duplicate barcode within file → error on 2nd row; unknown unit → error; `sell_price: "abc"` → error; Excel serial date `46000` parsed to ISO; valid rows pass.
- [ ] Step 2: Implement; run → PASS. Import page: upload → preview table with error rows highlighted → commit valid rows → summary.

### Task 10: Prescriptions & label (1.1, 1.3 preview)

**Files:** Create `src/features/prescriptions/{PrescriptionsPage,NewPrescriptionPage,PrescriptionDetailPage,PatientPicker,DrugCombobox,PrescriptionItemRow}.tsx`, `src/features/labels/DrugLabel.tsx` (the "moment": envelope-styled label, 80×50mm print size), test `NewPrescriptionPage.test.tsx`

- [ ] Step 1: Tests: save disabled/blocked with error until each row has dose, times, days, meal timing; total qty shows `8` for 0.5×3×5; successful save navigates to detail with `RX-` number.
- [ ] Step 2: Implement (RHF `useFieldArray` + `PrescriptionInputSchema`; live `DrugLabel` preview beside form); run → PASS.

### Task 11: Dispensing, scanning, printing (1.2, 1.3)

**Files:** Create `src/features/dispense/{DispenseQueuePage,DispensePage,ScanInput,CameraScanner}.tsx`, `src/features/dispense/useScannerInput.ts`, `src/features/labels/PrintLabels.tsx`, `public/sounds/{ok,error}.mp3` (or WebAudio beep in `src/lib/beep.ts`), test `DispensePage.test.tsx`

**Interfaces:** `useScannerInput(onScan: (code: string) => void)` — global keydown buffer, chars within 50ms ending in Enter count as a scan even if focus is elsewhere (not while a dialog input is focused); `ScanInput` keeps focus.

- [ ] Step 1: Tests: scanning correct barcode marks item ✓; wrong barcode shows blocking red alert naming expected vs scanned drug; scanning already-scanned → "already scanned" notice, count unchanged; Confirm enabled only when all scanned; confirm → status dispensed, print dialog available.
- [ ] Step 2: Implement (`CameraScanner` via html5-qrcode in a Dialog; `react-to-print` prints one `DrugLabel` per item with lot + expiry from dispense result); run → PASS.

### Task 12: Stock screens (2.1–2.3)

**Files:** Create `src/features/stock/{ReceivePage,LotsPage,AlertsPage,ReorderPage,MovementsPage,AdjustDialog}.tsx`, test `ReceivePage.test.tsx`

- [ ] Step 1: Test: receive form with 2 lot rows computes total cost (Σ cost × qty) and on submit lots appear in LotsPage.
- [ ] Step 2: Implement (Alerts tabs: near / expired / low stock, with "write off expired" action → adjust type `expired`; Reorder table with window selector and suggested qty); run → PASS.

### Task 13: Analytics & dashboard (3.1–3.4)

**Files:** Create `src/features/reports/{ReportsPage,ProfitChart,TopSellers,DeadStock,LossReport,PurchaseCosts}.tsx`, `src/features/dashboard/DashboardPage.tsx`, test `DashboardPage.test.tsx`

- [ ] Step 1: Test: dashboard renders 4 stat figures from `/dashboard` and the expiring list.
- [ ] Step 2: Implement. Main chart = profit area/line by month (accent for profit, neutral for cost); top sellers as ranked list with thin bars; loss as bars by month (expired vs damaged, two quiet tones); purchase costs as line per supplier for a selected drug. Run → PASS.

### Task 14: Users, roles, profile (4.2, 4.3, 5.1, 5.2)

**Files:** Create `src/features/users/{UsersPage,UserFormDialog,RolesPage}.tsx`, `src/features/auth/{ProfilePage,ChangePasswordPage}.tsx`, test `RolesPage.test.tsx`

- [ ] Step 1: Tests: toggling a permission checkbox and saving persists; change password with wrong current shows error; reset password shows temp password once.
- [ ] Step 2: Implement; run → PASS.

### Task 15: Settings, activity log, backup (7.1–7.4)

**Files:** Create `src/features/settings/{ClinicSettingsPage,ActivityLogPage,BackupPage}.tsx`, test `BackupPage.test.tsx`

- [ ] Step 1: Tests: restore with invalid JSON file shows error and DB unchanged; activity log filters by table.
- [ ] Step 2: Implement (logo upload → data URL ≤ 300KB; alert days field; backup downloads `clinic-backup-YYYY-MM-DD.json`; note that daily auto backup needs backend); run → PASS.

### Task 16: Verification & design pass

- [ ] Step 1: `pnpm lint && pnpm typecheck && pnpm test && pnpm build` → all exit 0.
- [ ] Step 2: Run the app, screenshot dashboard, new prescription, dispense, reports in light + dark, `lo` + `en`; run the unslop checklist and ui-ux-pro-max pre-delivery checklist; fix findings.
- [ ] Step 3: README: how to run, demo accounts, how to switch to real API (`VITE_USE_MOCK=false`, `VITE_API_URL`).
