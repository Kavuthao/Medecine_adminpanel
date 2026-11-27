# ລະບົບຈັດການຢາຄລີນິກ · Clinic Pharmacy Admin

Frontend for a clinic that dispenses its own drugs: digital prescriptions, barcode-verified
dispensing, Lao labels, lot/expiry stock, and lot-based profit analytics.
Spec: `docs/superpowers/specs/2026-11-27-clinic-admin-design.md`.

## Run

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # Vitest + Testing Library + MSW
pnpm lint && pnpm typecheck && pnpm build
```

There is no backend yet. The MSW handlers in `src/mocks/` run a stateful fake API inside the app
itself (an axios adapter in `src/mocks/inProcess.ts`, no service worker), so it works on any static host.
There is no login page: the app always opens as the seeded **Admin** user.
Data is stored in `localStorage` (`clinic-db-v1`) and seeded with ~4 months of demo history.
You can reset it from *ສຳຮອງຂໍ້ມູນ → ລ້າງເປັນຂໍ້ມູນທົດລອງ*.

Demo accounts (still used by the tests and by the Users page):

| Role | Username / password |
|------|---------------------|
| Admin | `admin` / `admin123` |
| ແພດ (doctor) | `doctor` / `doctor123` |
| ພະນັກງານຂາຍຢາ (dispenser) | `pharma` / `pharma123` |

## Connecting a real API

1. Implement the endpoints in `src/mocks/handlers/*` (same paths, same JSON). Response shapes
   are typed in `src/api/types.ts` and inputs are the Zod schemas in `src/schemas/`.
2. Create `.env.local`:
   ```
   VITE_USE_MOCK=false
   VITE_API_URL=https://your-api.example.com/api
   ```
3. The app has no login page and sends `Bearer mock.1` (Admin). For a real API, add a login
   screen back and store the token from `POST /auth/login` in `src/stores/auth.ts`.

Domain rules the backend must keep (see `src/domain/` and `src/mocks/services.ts`):
- `total_qty = ceil(dose_qty × times_per_day × days)`
- Dispensing allocates lots FEFO (earliest expiry first, expired lots never used) and is atomic.
  When one lot cannot cover an item, the item is split into one row per lot.
- Every mutation writes `activity_logs`; every stock change writes `stock_movements`.
- Daily automatic backup has to run on the server.

## Structure

```
src/
  schemas/    Zod schemas for the 14 tables + form inputs + permission keys
  domain/     pure logic: dosing, FEFO, lot status, reorder, analytics, label text
  mocks/      in-memory DB, seed, services (mutations), MSW handlers
  api/        axios client, TanStack Query hooks, response types
  app/        router, guards, layout, nav
  features/   one folder per module (prescriptions, dispense, stock, reports, …)
  components/ shared UI (DataTable, LotChip, Combobox, …) + shadcn/ui in components/ui
  i18n/       lo (default) and en
```

Barcode scanning: USB scanners work anywhere on the dispense screen (they type fast and press
Enter). A camera can also be used through html5-qrcode.
Labels are 80 × 50 mm and are printed with react-to-print.
# Medecine_adminpanel
