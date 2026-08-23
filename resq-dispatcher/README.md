# ResQPartido — Dispatcher Console

The dispatcher-side web app for BilisSaklolo/ResQPartido. It shares the **same
Supabase project** as the citizen app (`resq-partido`), so a report submitted
on a citizen's phone appears on this dashboard in real time — no polling, no
separate backend.

## How it connects to the citizen app

- Same tables: `incidents`, `incident_media`, `profiles` (see the citizen
  app's `supabase/schema.sql`).
- `supabase/dispatcher_schema.sql` adds what the citizen app's schema doesn't
  need on its own: a `role` column on `profiles`, RLS policies that let a
  `dispatcher`/`admin` account read *every* incident (citizens can only read
  their own), and turns on Supabase Realtime for the `incidents` table.
- Run the citizen app's `schema.sql` first, then this app's
  `dispatcher_schema.sql`, in the Supabase SQL editor.
- Promote an account to dispatcher:
  `update public.profiles set role = 'dispatcher' where email = '...';`
- Copy `.env.local.example` to `.env.local` and fill in the **same**
  `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` the citizen app uses.

## What's built

- **Dashboard** — Emergency Alerts / Pending / Responded / Total stat cards,
  an Incident Types bar chart, and a Reports Overview trend chart. Both
  charts are computed live from the `incidents` table, so they update
  automatically as reports come in — no manual data entry.
- **Manage Alerts** — a live Leaflet + OpenStreetMap view of every
  active (unresolved) incident, color-coded by status, plus a matching list
  you can click through. Verify / Mark Responded buttons write straight back
  to Supabase.
- **Manage Reports** — the full report log with All / Pending / Verified /
  Responded filter tabs, reporter name + municipality, and the same
  verify/respond actions.
- **Analytics & Report** — reports-over-time (7/14/30 day toggle), incident
  type breakdown, a status pie chart, and a by-municipality breakdown.
- **Realtime sync** — `src/services/incidents.js` opens one Supabase Realtime
  channel on `public.incidents`; every screen re-fetches the moment a row is
  inserted or updated, from either app.

## Run it

```bash
npm install
cp .env.local.example .env.local   # fill in your Supabase project values
npm run dev                        # http://localhost:5174
```

## Status model

The citizen app writes `status: "pending"` on submit. This dashboard treats
that pipeline as: **Pending** → dispatcher clicks **Verify** → `acknowledged`
("Verified" in the UI, matches the Figma) → dispatcher clicks **Mark
Responded** → `resolved` ("Responded" in the UI). `verified_at` /
`responded_at` timestamps (added by the schema patch) let the trend charts
plot each stage over time, not just the initial report.

## Notes / next steps

- The map centers on Goa, Camarines Sur by default; adjust
  `DEFAULT_CENTER` in `src/components/IncidentMap.jsx` if you want a
  different default view.
- Tile requests go to the public `tile.openstreetmap.org` — fine for
  development/demo/thesis-defense traffic; swap in a paid tile provider
  (MapTiler, Stadia, etc.) before any real production rollout, per OSM's
  usage policy.
- Incident media (photos/videos) is fetched via `incident_media(*)` in
  `getAllIncidents` but not yet surfaced in the UI — add a lightbox in
  `ManageReports`/`ManageAlerts` when you're ready.
