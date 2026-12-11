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
