# Planned Features

Rough implementation notes for features that don't exist yet. Every entry is a starting point to refine before implementing it, not a final design.

- **The number is the priority:** item 1 is next. When priorities change, reorder and renumber the items.
- **Refer to other items by name**, never by number (e.g. "depends on _Settings_"), so renumbering never breaks a reference.
- Completed items are deleted (see the feature workflow in AGENTS.md).
- Tasks that are triggered by an external event, not by priority, are listed at the end under _Triggered tasks_.

Effort: **S** = hours, **M** = a few days, **L** = a week or more.

---

## 1. Export by category: choose what to include (M)

Refactoring of the export for a tax advisor. Since costs and income each have one free-text category (migration 0014), the export should not care whether an entry is a cost or income, nor about any type: it exports categories. Today the dialog (`TaxExportDialog.vue`) only has the checkboxes "Costs" and "Income", and every category of the year is included.

- **UX:** after picking the year, the dialog lists the categories of that year, each with its count and sum, grouped under "Costs" and "Income" (e.g. "Handwerkerleistungen, 3 entries, 1.250,00 €"). All are ticked by default; the user unticks what to leave out (e.g. "Miete" or "Gehalt" when the advisor doesn't need them). "Select all / none" per group. The summary below updates as categories are ticked. Entries without a category are a group of their own ("No category"), unticked by default (decided 2026-12-11).
- **Remember the choice** (decided 2026-12-11): store the excluded categories as a setting (key/value, see "Setting" in AGENTS.md), so next year's export starts with the same selection. Compare by `categoryKey` (case-insensitive).
- **Plan:** `TaxExportSelection` gets the selected category keys per kind instead of `includeCosts` / `includeIncome` (a kind with nothing selected leaves out its sheet, as today). `exportedCosts` and `exportedIncome` in `types/tax-export.ts` then share one function over "entries with a date, category and amount"; the sheets (`types/tax-export-sheets.ts`) are already the same for both (`entrySheet`).
- **Native side:** no change; it only carries out the plan.
- Builds on nothing; do it before _Better layout of the tax export workbook_, which then lays out the chosen categories.
- Tests: the selection in `test/types/tax-export.spec.ts` (excluded categories, case-insensitive keys, a kind without any selected category), the summary in `useTaxExport.spec.ts`.

---

## 2. Better layout of the tax export workbook (S–M)

The workbook of the export for a tax advisor (`Ausgaben <year>.xlsx`, `Einnahmen <year>.xlsx` or `Einnahmen und Ausgaben <year>.xlsx`, after what is exported) works, but looks poor: plain grid, fixed column widths, no visual grouping. It is the first thing the tax advisor sees, so it should read like a tidy statement.

- Where: the cells and column widths come from `buildTaxExport` (`src/types/tax-export.ts`), the formats from `src-tauri/src/tax_export/workbook.rs` (`Formats`: title, header, text, amount, date). The plan stays generic (sheets, columns, rows, footer); new looks become new cell or column kinds in the plan, so the native side keeps no texts of its own.
- First step: export a sample year, then agree on the look with the user (mockups of the sheets side by side) before changing code.
- Ideas to decide on:
  - An Excel table (`rust_xlsxwriter::Table`): header style, banded rows and filter buttons in one step; or a header fill colour + thin row borders.
  - Column widths that fit the content (`Worksheet::autofit`, with a maximum for description and notes, wrapped text there).
  - A clear title block (title, tax year, created on, "Erstellt mit HomeBase", currency), set apart from the table.
  - Group rows per category: a category heading row, its entries, a subtotal row; the grand total at the end (`SUBTOTAL` formulas, so filtering keeps the sums right, or fixed numbers, as now).
  - Number and date formats: amounts right-aligned with the currency; dates as in Settings → General.
  - The receipt column: the link text as the file name, links styled as links; "kein Beleg" in a muted colour so missing receipts stand out.
  - Totals sheet: one row per category (count, sum), the totals highlighted.
  - Printing: landscape, fit to one page wide, the header row repeated on each page, page numbers in the footer, the title in the header.
- The layout must work for the costs sheet, the income sheet and the totals sheet. With both exported, the totals sheet has a part per kind, each starting with a heading row in plain text ("Ausgaben", "Einnahmen"), and two total rows in the footer ("Summe Ausgaben", "Summe Einnahmen"); a heading cell kind would set those parts apart.
- Tests: the cell kinds and their parsing in `tax_export/tests.rs`, the plan in `test/types/tax-export.spec.ts`.

---

## 3. Backups include documents (M)

Documents (the `attachments` table, migration 0005) are files in `attachments/` next to the database. Backups (Settings → Data) still contain only the database, and JSON/CSV exports only the data, so a backup is not complete yet.

- **Backup as ZIP:** `homebase.db` (via `VACUUM INTO`, as today) plus the `attachments/` folder in one `.zip`. New crate `zip` with minimal features (deflate through the `flate2` that is already compiled; no bzip2/zstd/lzma). Restoring old `.db` backups must keep working.
- **Restore:** validate the database in the ZIP as today (`inspect_backup`), then swap the database **and** the `attachments/` folder, keeping the previous folder next to `homebase.before-restore.db`. Roll back both on failure.
- **Export / import:** decide whether the JSON export becomes a ZIP with the files too, or stays data-only (and says so).
- **Then remove the interim safety net:** today `restore_backup` / `import_json` call `attachments::set_aside_orphans`, which moves files the new data doesn't use into `attachments.before-restore` / `attachments.before-import`, so the startup cleanup can't delete them. Remove it, and the notes in `RestoreBackupDialog.vue`, `ImportDataDialog.vue` and `BackupRestoreCard.vue`, once backups carry the files.
- Later, for documents: a "Save a copy…" action, and previews/thumbnails of images and PDFs (needs an asset protocol scope or a Rust command that returns the bytes; the CSP stays offline-only). This includes the receipts of costs (`AttachmentList` with a `cost` owner).

---

## 4. Calendar View

As a user i want to be able to view upcoming events, payments, deadlines etc. in a calendar overview
I want to be able to import calendars, such as with state holidays etc.
I want to be able to create custom events such as appointments.

---

## 5. Automatic backups (S)

Backups today are made by hand (Settings → Data, `create_backup`). Make them automatic so nobody loses data by forgetting.

- Settings → Data: a switch "Back up automatically", a folder (picked with the dialog) and how many backups to keep (e.g. 10). New settings (key/value, see "Setting" in AGENTS.md); off by default until a folder is chosen.
- On start: if the newest automatic backup is older than a day, call the existing backup command into the folder with a dated name (`homebase-YYYY-MM-DD.db`), then delete the oldest automatic backups beyond the limit. Only files that match the name pattern are ever deleted.
- Show "Last automatic backup: <date>" in the settings; a failed backup is an inline error there, never a blocking dialog at start.
- After _Backups include documents_ the same flow writes the ZIP; nothing else changes.
- Tests: the "is a backup due" and "which files to delete" rules as pure functions in `types/`; Rust tests for the delete step if it lives there.

---

## 6. Contract deadlines (M)

Many recurring costs are contracts (insurance, electricity, gas, internet, mobile, gym) that renew automatically unless cancelled in time. Missing the notice period (Kündigungsfrist) is expensive, so HomeBase should warn in time. Aimed at German contracts; no legal advice, the user enters the dates.

- A recurring cost can get contract details: minimum term end or renewal date, notice period (value + unit: days, weeks, months), renewal period (e.g. 12 months). From these the next cancellation deadline is calculated ("cancel by 30.09.2027"), not stored.
- Data: a child table of `recurring_costs` (`recurring_cost_id … ON DELETE CASCADE`, one row per cost) or columns on `recurring_costs`; decide with the user. Contracts without a fixed term ("monthly cancellable") are a valid case.
- UI: an optional "Contract" section in the recurring cost form; the deadline next to the entry on the Recurring tab; a dashboard widget "Contract deadlines" (next 90 days, overdue ones first) per "Adding a dashboard widget" in AGENTS.md.
- Optional: "Cancelled on" to stop the warnings and set the end date of the recurring cost.
- Tests: the deadline calculation (month ends, notice in weeks, renewal after the minimum term) in `test/types/`.

---

## 7. Cost of ownership per object (S)

The object page shows what an object has cost so far: purchase price plus every cost linked to it (its own costs and the costs of its maintenance records), as a total and per year since the purchase or installation date.

- Pure calculation from loaded data (no migration): a function in `types/` that sums the costs of an object.
- Avoid counting the purchase twice: a purchased investment also has a cost "Purchase" linked to the investment, and the object has a purchase price. Check which links exist and decide with the user.
- Shown as a small summary on `HouseholdObjectView.vue` (e.g. in its `MetaList`); optionally a column in the category list.
- Tests: the sum and the per-year figure (no purchase date, purchase this year) in `test/types/`.

---

## 8. Meter readings (M)

Record meter readings (electricity, gas, water, heat, PV production) and see the consumption. Readings are entered by hand, so this needs no hardware (unlike _Garden monitoring_ in `ResearchTopics.md`).

- A meter is a household object (e.g. category "Meters"); readings are its child table `meter_readings` (`household_object_id … ON DELETE CASCADE`, `read_on` date, value as integer in a fixed unit, e.g. thousandths of kWh or m³, UNIQUE per object and date). The unit as an attribute of the object or a column on the readings; decide then. Register in `reloadObjectChildren()`.
- Object page: a list of readings (add, edit, delete) and a chart of the consumption per month or year (consumption = difference between readings, spread over the days between them).
- Dashboard widget "Consumption" (one series per meter, via `DashboardChart`), with the same period last year for comparison.
- Handle a meter change (new meter starts at 0): a reading can be marked as "new meter".
- Tests: the consumption calculation (uneven intervals, meter change, missing readings) in `test/types/`.

---

## 9. Keyboard shortcuts (S)

`Ctrl+K` already opens the search (`AppSidebar.vue`). Add a few more so the app feels like a desktop app:

- `Ctrl+N`: the main "add" action of the current page (new object, cost, income, project…). Each view registers its action; one small composable handles the key and ignores it while a dialog is open or an input has focus.
- `Ctrl+1` … `Ctrl+6`: go to the sidebar pages.
- `F1` or `Ctrl+/`: a dialog that lists the shortcuts (texts in `en.ts` and `de.ts`).
- Tests: the composable (which action runs, ignored in inputs and dialogs).

---

## 10. Background mode: tray icon, start with Windows, reminders (M)

HomeBase reminds the user of what is due even when its window is closed, like other desktop apps in the notification area.

- **Tray icon** (Tauri's `tray-icon` feature): closing the window hides it to the tray instead of quitting (setting, on by default once this ships?); the tray menu has "Open HomeBase" and "Quit".
- **Start with Windows** (`tauri-plugin-autostart`): a switch in Settings → General, off by default; starts hidden in the tray.
- **Reminders** (`tauri-plugin-notification`): once a day (at start and then every few hours while running) one Windows notification summarising what is due: overdue or due-soon maintenance, recurring payments due, contract deadlines (see _Contract deadlines_). Clicking it opens the matching page. Never the same reminder twice a day; a switch to turn reminders off.
- Without the window open nothing else runs: the tray process only checks the dates from the database.
- New crates/plugins and capabilities (least privilege in `capabilities/default.json`): discuss with the user first. Check the behaviour on Linux too (tray support differs).
- Tests: "what is due today" as a pure function in `types/` (reuse the maintenance and recurring schedules).

---

# Triggered tasks

Done as soon as their trigger happens, whatever the priorities above.

## Move TypeScript toolchain from prerelease to stable (S)

**Trigger:** stable releases of TypeScript 7.1 and `@vue/content-mapper` ship.

TypeScript 7.1 beta and the `@vue/content-mapper` alpha are in use (type check is about 6x faster than TS 6 + `vue-tsc`: about 1 s vs 6 s). When stable releases ship:

- Replace the exact prerelease pins in `package.json` with the stable versions and remove `overrides.typescript`.
- Re-read the content-mapper docs for option or CLI changes and re-run `npm run typecheck` and `npm run build`.
- Check whether Vuetify (or the mapper) now accepts native attributes/events on `v-btn`; if so, revert the `v-bind="{ onClick: … }"` workarounds to plain `@click` and similar.
- Re-check Vue editor support for TS 7 and update the notes in `README.md` and `AGENTS.md`.
- Re-check `oxlint-tsgolint` against the stable TS 7.1 (`npm run lint`).
- **Vue template linting:** Oxlint checks only the `<script>` of `.vue` files, so template rules (e.g. `vue/max-template-depth`, attribute order) are missing, and its type-aware rules don't see `<script>` blocks in `.vue` files. Check whether Oxlint has native Vue template support by now, or whether typescript-eslint supports TS 7, so that ESLint + eslint-plugin-vue could cover the templates (`@oxlint/migrate` translates the config).
