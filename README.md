# HomeBase

HomeBase is a personal household management desktop application. It is a central place to plan and monitor household-related information: projects with their planned investments, purchased household objects (heating, solar, appliances, …), purchase prices, documents (invoices, manuals, warranty certificates) and maintenance.

In the future there might be features to control and monitor smart home devices, see PlannedFeatures.md.

### Current state

With HomeBase you can currently:

- **See your household at a glance** on a dashboard you arrange yourself: upcoming maintenance, costs and income (over time or by category), income compared with costs, recent purchases, planned investments and the inventory.
- **Plan projects** (e.g. renovating the house, restoring a car), each with its investments by priority, target dates, budgets and savings progress, and move them into the inventory once purchased. A roadmap shows, from your recurring income and costs, when each purchase is affordable and when each project is done (as a savings curve or a timeline).
- **Keep an inventory** of everything in your household, organised in your own categories, with the details that matter to you (e.g. "Power = 12.5 kW").
- **Store documents** such as invoices, manuals and warranty certificates with the object they belong to.
- **Stay on top of maintenance**: recurring tasks show when they are due or overdue, and a history records what was done, what it cost and the receipts.
- **Track household costs and income** on the Finances page (one-time or recurring, e.g. insurance, rent paid or received, PV feed-in payments, interest) with their receipts and statements, filtered by year, month and category. Mark a new entry as recurring right in its form; recurring entries remind you when a payment is due, or record themselves when they are paid automatically.
- **Prepare the documents for your tax advisor**: file costs and income under a category (pick one of the suggestions, e.g. Handwerkerleistungen or Gehalt, or type your own), then export a year into a new folder: an Excel summary of the costs and the income plus their receipts, one subfolder per category. HomeBase only collects and exports; it gives no tax advice.
- **Find anything quickly** across objects, their attributes and investments.
- **Keep your data safe and portable** with backups, restore, and JSON/CSV export and import.
- **Use it your way**: English or German, your number, date and currency format, light or dark theme.

All data stays local: no server, no internet connection and no account are needed.

> **AI disclaimer:** This project was developed with the help of AI coding assistants (Claude Code). AI-generated code is reviewed and tested by the maintainer, but it may still contain mistakes. The app manages personal financial and household data, so back up your data regularly (_Settings → Data_) and use it at your own risk.

---

## 1. Technology stack

| Component          | Technology                                              | Version  |
| ------------------ | ------------------------------------------------------- | -------- |
| Language           | TypeScript (strict)                                     | 7.1 beta |
| Frontend framework | Vue 3, Composition API, `<script setup lang="ts">`      | 3.5      |
| Build tool         | Vite (Rolldown bundler, Oxc minifier)                   | 8.3      |
| UI framework       | Vuetify + Material Design Icons (`@mdi/font`, bundled)  | 4.3      |
| Routing            | Vue Router (hash history)                               | 5.5      |
| State              | Vue reactivity + composables (no Pinia)                 | –        |
| Desktop framework  | Tauri                                                   | 2.12     |
| Native backend     | Rust                                                    | stable   |
| Database           | SQLite via the official Tauri SQL plugin (`sqlx`)       | 2.6      |
| Charts             | Apache ECharts via `vue-echarts` (tree-shaken, offline) | 6 / 8    |

The project targets **Node.js 26 LTS** (pinned to `26.13.1` in `.node-version`, enforced via `engines` in `package.json`).

Deliberate version choices:

- **TypeScript 7.1 beta (prerelease, on purpose).** TypeScript 7 is the native (Go) compiler. It has no JavaScript compiler API, so `vue-tsc` no longer works. `.vue` files are type-checked by plain `tsc` through the `@vue/content-mapper` alpha (needs TS 7.1+; `contentMappers` in `tsconfig.app.json`, and `tsc` must run with `--runExternalCode`). Versions are pinned exactly and `package.json` has an `overrides` entry for `typescript`, because npm's peer ranges (`>= 5.8`, `*`) don't match prereleases. Type checking is about 6x faster than TS 6 + `vue-tsc` (about 1 s vs 6 s). Switch to stable releases and drop the `overrides` entry when TS 7.1 and a stable content mapper ship. The mapper always reports unknown props/events, and Vuetify doesn't declare native ones such as `onClick` on `v-btn`, so those are written as `v-bind="{ onClick: … }"` (see [AGENTS.md](AGENTS.md)). Editor support for Vue templates is weaker under TS 7 for now.
- **Tauri 2, not 3.** Tauri 3 and its plugins are only available as alphas.
- **Vue Router 5** lists Pinia only as an _optional_ peer dependency, so it is not installed.
- **Vuetify 4, styled after Windows 11.** The themes and component defaults (`plugins/vuetify.ts`) and `main.css` give Vuetify the Windows 11 look: the Windows type ramp as `hb-*` classes, 40 px controls, the Windows button and info bar styles, a grey window with a lighter page layer. Vuetify 4 no longer resets heading and paragraph margins, so `main.css` does that too.

## 2. Required development tools

End users only need the installer. **WebView2** is preinstalled on Windows 10/11, and the installer downloads it if it's missing.

Developers need:

| Tool                                         | Notes                                                                                                                                                                                                                                         |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Node.js 26 LTS** (npm 11)                  | `node -v`. Version managers that read `.node-version` (Nodist, fnm, …) pick it up automatically                                                                                                                                               |
| **Rust** (stable, MSVC toolchain on Windows) | Install via [rustup](https://rustup.rs) or `winget install Rustlang.Rustup`. **Restart VS Code / your terminal afterwards**: running terminals don't see the new `PATH`, and `tauri dev` then fails with `cargo metadata … program not found` |
| **Microsoft C++ Build Tools** (Windows)      | Visual Studio 2022 / Build Tools with the _Desktop development with C++_ workload                                                                                                                                                             |
| **WebView2 Runtime** (Windows)               | Preinstalled on Windows 10 (current builds) and 11                                                                                                                                                                                            |
| Linux / macOS                                | See [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) (WebKitGTK, Xcode CLT, …)                                                                                                                                                |

The first production build downloads the WiX and NSIS toolsets from GitHub, so it needs an internet connection once.

## 3. Installation

```bash
npm install
```

npm 11 skips dependency install scripts by default, and you'll see a warning for `esbuild`'s `postinstall`. This is harmless: that script only verifies the platform binary, which npm installs anyway.

**Nodist users:** `nodist npm <version>` downloads npm's GitHub _source_ archive. For npm ≥ 7 that archive lacks bundled packages such as `@npmcli/config`, so npm crashes with `MODULE_NOT_FOUND`. Replace the folder `Nodist\npmv\<version>` with the contents of the published tarball (`https://registry.npmjs.org/npm/-/npm-<version>.tgz` → `package/`).

Cargo fetches the Rust dependencies automatically on the first `tauri dev` / `tauri build`.

## 4. Local development

Use the `make` targets from the project root (they run in PowerShell, so this is Windows-only; `make` must be installed, e.g. `winget install ezwinports.make`):

| Command          | Purpose                                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `make startup`   | Start the app: runs `npm run tauri dev`                                                                                                                                               |
| `make stop`      | Stop the HomeBase window and the Vite dev server (port 1420)                                                                                                                          |
| `make teardown`  | `make stop`, plus leftover Vite/Vitest/Tauri CLI processes and Rust build tools (`cargo`, `rustc`, `cargo-llvm-cov`, `rustup`, machine-wide). VS Code's language servers keep running |
| `make test`      | Everything in one go: `npm run format:check`, `npm run lint`, `npm run typecheck`, then `npm run test:coverage`, then `npm run coverage:rust` (tests with the 100% coverage gate)     |
| `make linting`   | Format all files (Oxfmt), then lint with `--fix` (Oxlint). Prints the problems it couldn't fix                                                                                        |
| `make audit-fix` | `npm audit fix` (compatible fixes only, never `--force`), checks `node_modules` against the lock file, then `scripts/audit.mjs` (pass/fail with `audit-allowlist.json`)               |

`make startup` starts the Vite dev server on `http://localhost:1420` and opens the native HomeBase window. Stop it with `Ctrl+C` in the terminal, or run `make stop` from another terminal.

- `.vue`, `.ts` and CSS/theme changes are hot-reloaded (HMR) without restarting the app.
- Changes under `src-tauri/` (Rust, `tauri.conf.json`, migrations) trigger a native recompile and restart.
- The development database is the same as the installed app's (see §6) and persists between restarts.

On the very first start, Vite may print "optimized dependencies changed. reloading" once while it pre-bundles the Vuetify components. This happens only once (cached in `node_modules/.vite`).

Other npm scripts:

| Command                                   | Purpose                                                                                            |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `npm run dev`                             | Vite only (browser). The database is **not** available outside Tauri.                              |
| `npm run typecheck`                       | Type check with `tsc -b --runExternalCode` (includes `.vue` files)                                 |
| `npm run build`                           | Type check and build the frontend into `dist/`                                                     |
| `npm run lint` / `npm run lint:fix`       | Oxlint with type-aware rules (`.oxlintrc.json`: complexity limits, layer rules); warnings fail too |
| `npm run format` / `npm run format:check` | Oxfmt (`.oxfmtrc.json`, Prettier-compatible)                                                       |

**Linting and formatting:** Oxlint and Oxfmt instead of ESLint/Prettier, because typescript-eslint doesn't run on TypeScript 7. Oxlint checks only the `<script>` of `.vue` files, not templates. Install the recommended VS Code extension (`oxc.oxc-vscode`, see `.vscode/extensions.json`) for lint results and format-on-save in the editor. CI fails on lint errors, unformatted files and high/critical `npm audit` advisories. An advisory without a fixed version can be accepted in `audit-allowlist.json` (with a reason and an expiry date); `scripts/audit.mjs` reports it as allowed until then, and reports entries that are no longer needed.

### Unit tests and coverage

The backend has 100% test coverage, and CI enforces it. "Backend" means the TypeScript data layer (`src/composables`, `src/services`, `src/repositories`, `src/infrastructure`, `src/types`, `src/utils`) and the Rust code in `src-tauri/src`. Vue components are not unit-tested.

| Command                 | Purpose                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`              | TypeScript tests (Vitest, `test/**/*.spec.ts`, mirroring `src/`)                                                                      |
| `npm run test:watch`    | Same, re-running on every change                                                                                                      |
| `npm run test:coverage` | TypeScript tests + coverage report; fails below 100% (lines, branches, functions, statements). Writes an `lcov` report to `coverage/` |
| `npm run test:rust`     | Rust tests (`cargo test`)                                                                                                             |
| `npm run coverage:rust` | Rust tests + coverage (`cargo llvm-cov`); fails below 100% lines                                                                      |

- **Run `npm run build` once before the Rust tests on a fresh checkout.** `tauri::generate_context!` embeds `dist/` at compile time.
- `coverage:rust` needs a one-time setup: `rustup component add llvm-tools-preview`, plus `cargo-llvm-cov`. Either download the prebuilt `cargo-llvm-cov-x86_64-pc-windows-msvc.zip` from its [GitHub releases](https://github.com/taiki-e/cargo-llvm-cov/releases) and put `cargo-llvm-cov.exe` into `%USERPROFILE%\.cargo\bin` (no compiling), or run `cargo install cargo-llvm-cov --locked -j 2` (compiles it; `-j 2` keeps the PC usable).
- Rust builds use all CPU cores by default. On a machine with little RAM, set `CARGO_BUILD_JOBS=2` before `npm run coverage:rust`.
- **Coverage exclusions (Rust):** `main.rs`, `app.rs` (Tauri builder, plugins, startup message box) and `commands.rs` (1–3 line `#[tauri::command]` wrappers). They only contain wiring that needs a running Tauri app. All logic lives in `data_transfer/` and `attachments/` (service + repository), `db.rs`, `error.rs`, `migrations.rs` and `startup.rs` and is tested there. Keep it that way: don't add logic to the excluded files.
- TypeScript tests mock the Tauri APIs (`@tauri-apps/plugin-sql`, `-dialog`, `-log`, `@tauri-apps/api/core`). Each layer's tests mock the layer below: repository tests mock `infrastructure/database.ts`, service tests mock the repositories, composable tests mock the services. The allowed imports between layers are lint rules (`.oxlintrc.json`); `test/architecture.spec.ts` checks that no SQL appears outside `repositories/`. Rust tests use real SQLite files in a temporary folder or an in-memory pool (shared helpers in `src-tauri/src/test_support.rs`).

## 5. Production build

```bash
npm run tauri build
```

Output (Windows):

| Artifact                                         | Path                                                                    |
| ------------------------------------------------ | ----------------------------------------------------------------------- |
| Executable                                       | `src-tauri/target/release/homebase.exe`                                 |
| NSIS installer (recommended, per-user, no admin) | `src-tauri/target/release/bundle/nsis/HomeBase_<version>_x64-setup.exe` |
| MSI installer                                    | `src-tauri/target/release/bundle/msi/HomeBase_<version>_x64_en-US.msi`  |

The app uses the operating system's WebView (WebView2 / WebKit). No Chromium or Node.js runtime is bundled. The installer is about 4 MB.

### Versions and releases

**Never edit version numbers by hand.** `package.json`, `src-tauri/Cargo.toml` and their lock files contain the placeholder `0.0.0` (`tauri.conf.json` reads it from `package.json`). The real version is the latest git tag `vX.Y.Z`, so local builds show `0.0.0`.

A release is created by merging a pull request into `main` with **one** of these labels:

| Label    | Effect          | Example             |
| -------- | --------------- | ------------------- |
| `major`  | breaking change | `v0.4.2` → `v1.0.0` |
| `minor`  | new feature     | `v0.4.2` → `v0.5.0` |
| `patch`  | fix             | `v0.4.2` → `v0.4.3` |
| _(none)_ | no release      |                     |

`.github/workflows/release.yml` then runs the full CI on the merged commit, tags it, creates a **draft** release (notes generated from the merged pull requests), builds the Windows (NSIS + MSI) and Linux (`.deb`, `.rpm`, `.AppImage`) installers and attaches them. Review the draft under **Releases**, then click **Publish release**. `scripts/release-version.mjs` computes the version (`next <part>`) and writes it into the files on the build machine (`apply <version>`).

If a build fails after the tag was created: fix the cause and use **Re-run failed jobs** on that run, or delete the draft release and the tag and merge again.

## 6. Database location

The database file is `homebase.db` in the application directory resolved by Tauri for the identifier `com.homebase.desktop`:

| OS      | Path                                                                                                       |
| ------- | ---------------------------------------------------------------------------------------------------------- |
| Windows | `%APPDATA%\com.homebase.desktop\homebase.db` (e.g. `C:\Users\<you>\AppData\Roaming\com.homebase.desktop\`) |
| macOS   | `~/Library/Application Support/com.homebase.desktop/homebase.db`                                           |
| Linux   | `~/.config/com.homebase.desktop/homebase.db`                                                               |

SQLite runs in WAL mode, so `homebase.db-wal` and `homebase.db-shm` may appear next to it. To back up the data, use **Settings → Data → Create backup** (a consistent snapshot via `VACUUM INTO`, safe while the app is running). To copy the files by hand instead, close the app first and copy all three files.

Restoring a backup or importing a JSON export keeps the previous data next to the database as `homebase.before-restore.db` or `homebase.before-import.db`. Each restore or import overwrites the previous copy.

**Documents** are copied into the folder `attachments/` next to the database (unique file names; the original name and other details are in the `attachments` table). At startup HomeBase deletes files there that no document refers to any more (e.g. after deleting a document or its object; files younger than an hour are kept). Backups and exports do **not** contain these files yet: after a restore or import, files the new data doesn't use are moved to `attachments.before-restore/` or `attachments.before-import/` instead of being deleted. To back up documents by hand, copy the `attachments/` folder too.

The database is outside the install directory, so it survives restarts, updates and reinstalls. Uninstallers leave it in place unless you explicitly choose to delete app data.

**Implementation detail:** the SQL plugin resolves relative `sqlite:` paths against Tauri's `app_config_dir()` (verified in `tauri-plugin-sql` 2.6 source, `wrapper.rs`). On Windows and macOS this is the same directory as `app_data_dir()`. Only on Linux does it resolve to `~/.config/…` instead of `~/.local/share/…`.

**Changing the identifier changes the directory.** Never change `identifier` in `tauri.conf.json` after release without migrating the data.

## 7. Database architecture and migrations

```text
Vue component ──► composable ──► service ──► repository ──► infrastructure/database ──► Tauri SQL plugin ──► SQLite
                 (controller)   (orchestration) (SQL)                     └─ transaction() ──► Rust execute_transaction
```

- **Components never contain SQL.** They use composables such as `useInvestments()` (shared state, loading/error, reload after writes).
- **Value objects** (`*Values` classes in `src/types/`) hold the validation and normalising rules, e.g. `HouseholdCategoryValues.from(input)` trims the name and checks the icon.
- **Services** (`src/services/*.service.ts`) build the value object, call repositories and turn results into user-facing messages. No SQL.
- **Repositories** (`src/repositories/*.repository.ts`) contain all SQL for one entity, map `snake_case` rows to typed `camelCase` objects and turn constraint failures into typed errors (`DuplicateValueError`, `MissingReferenceError`).
- **`infrastructure/database.ts`** is the single access point. It holds the one shared connection and wraps every failure in a `DatabaseError`. Always use `$1, $2, …` placeholders; never interpolate values into SQL.
- **Transactions:** writes that must succeed together (an object and its attributes, a category and its objects) go through one `transaction([...])` call. It runs in Rust (`src-tauri/src/db.rs`), because the plugin's connection pool can't keep `BEGIN`/`COMMIT` on one connection across separate frontend calls.
- The Rust side follows the same layers: `commands.rs` (controllers) → `data_transfer/mod.rs`, `attachments/mod.rs` (services) → their `repository.rs` (SQL) → `db.rs`.
- **Consistency rules in the schema:** dates are checked with `CHECK (date(x) IS x)`, enumerations with `CHECK … IN (…)`. Triggers make sure a maintenance record and its task belong to the same object, and that a document has exactly one owner (an object or a maintenance record). When a maintenance task was last done is calculated from its history, not stored twice.
- Money is stored as **integer cents**.

### How migrations run

1. The migrations are SQL files in `src-tauri/migrations/`, compiled into the binary via `src-tauri/src/migrations.rs`.
2. `plugins.sql.preload` in `tauri.conf.json` makes the plugin open the database during **native startup, before any window is created**, and apply all pending migrations.
3. Applied versions are recorded in the `_sqlx_migrations` table (with checksums). Each migration runs **once**.
4. Each migration runs **in a transaction**. If one fails, it is rolled back, the database stays at the last good version, and HomeBase exits instead of running against an inconsistent schema. Before exiting it shows a native error dialog with the details and writes the error to the log file (see [Logs](#logs)); in `tauri dev` it is also printed to the terminal.

### Adding a migration

1. Create the next numbered SQL file, e.g. `src-tauri/migrations/0007_create_expenses.sql` (LF line endings, enforced by `.gitattributes`).
2. Register it at the end of the list in `src-tauri/src/migrations.rs`:

   ```rust
   Migration {
       version: 7,
       description: "create_expenses",
       sql: include_str!("../migrations/0007_create_expenses.sql"),
       kind: MigrationKind::Up,
   },
   ```

3. Run `npm run tauri dev`. The migration is applied at startup.

Rules:

- **Never edit, renumber or delete a migration that has already run on any machine.** The checksum check would refuse to start. Fix mistakes with a new migration.
- Write additive, data-preserving SQL (`ALTER TABLE … ADD COLUMN`, new tables, data copies). For destructive table rebuilds, copy the data into the new table inside the same migration.

### Logs

HomeBase writes a log file via `tauri-plugin-log` (set up in `src-tauri/src/app.rs`):

- Location: `%LOCALAPPDATA%\com.homebase.desktop\logs\homebase.log` on Windows, `~/Library/Logs/com.homebase.desktop/` on macOS, `~/.local/share/com.homebase.desktop/logs/` on Linux.
- Level `Info` in release builds, `Debug` in dev builds (also printed to the terminal); `sqlx` only logs warnings. Rotated at 1 MB; the last 5 old files are kept.
- Contents: app start, startup errors and panics, backup/restore/export/import results, failed commands and database queries (SQL text only, never parameter values), and uncaught frontend errors (`src/infrastructure/log.ts`, wired up in `main.ts`).

## 8. Security

- **Capabilities** (`src-tauri/capabilities/default.json`): only `core:default`, `sql:allow-select`, `sql:allow-execute`, `dialog:allow-save`, `dialog:allow-open` (native file pickers for backup/export) and `log:allow-log` (frontend messages to the log file). The backup/export/import commands in `data_transfer/` only receive paths the user picked in those dialogs. Documents: `store_attachment_file` only receives the path of the file the user picked; `open_attachment` takes a document **id**, looks up its stored file name itself, rejects names with path separators and opens the file with the system's default app (crate `open`). The frontend never passes a path inside the app data folder.
- `sql:allow-load` is **not** granted. The frontend can only use the database preloaded by the native side and cannot open or create other database files.
- There is no filesystem, shell or HTTP access from the frontend.
- A strict Content Security Policy is set in `tauri.conf.json`. `style-src 'unsafe-inline'` is required because Vuetify injects its theme at runtime. Scripts are restricted to `'self'`.
- Everything works offline. Fonts and icons are bundled, with no CDN.

## 9. Project structure

```text
HomeBase/
├── index.html
├── package.json
├── vite.config.ts               # Vite + Vuetify plugin, fixed port 1420 for Tauri
├── vitest.config.ts             # Unit tests + 100% coverage thresholds
├── tsconfig*.json
├── public/                      # Static files (favicon)
├── src/
│   ├── main.ts                  # App bootstrap (router, Vuetify, global error handler)
│   ├── App.vue                  # Shell: sidebar + routed view
│   ├── assets/styles/main.css   # Global styles: type ramp, control sizes, window layout, buttons, alerts, focus
│   ├── plugins/                 # themes.ts (light and dark, Windows 11 colours), vuetify.ts (locales, component defaults)
│   ├── i18n/                    # t(), language + number format + currency (reactive); messages/en.ts, de.ts
│   ├── router/index.ts
│   ├── types/                   # Domain types + value objects (*Values: validation rules), data-transfer, search
│   ├── utils/                   # currency.ts (amounts in cents), date.ts, text.ts, error.ts, attribute-value.ts, file-size.ts,
│   │                            # chart-options.ts (ECharts options of the dashboard charts),
│   │                            # roadmap-chart.ts (ECharts options of the project roadmap), color.ts (contrast)
│   ├── infrastructure/          # database.ts (select/execute/transaction), database-error.ts, log.ts
│   ├── repositories/            # SQL + row mapping per entity, data-transfer commands, repository-errors.ts
│   ├── services/                # Orchestration: value object → repository, user-facing messages
│   ├── composables/             # Controllers: useProjects, useInvestments, useProjectRoadmap, useHouseholdCategories, useHouseholdObjects, useAttachments,
│   │                            # useMaintenance, useCosts, useRecurringCosts, useIncome, useRecurringIncome,
│   │                            # useTaxExport,
│   │                            # useSettings, useDashboard, useDataTransfer, reloadObjectChildren,
│   │                            # useAsyncAction, useAutoSave, useNotifications (toasts)
│   ├── components/
│   │   ├── layout/AppSidebar.vue
│   │   ├── common/              # Shared building blocks: PageHeader, ListSection, ListRow, MetaList, StatusBadge,
│   │   │                        # ActionsMenu, AppDialog, ConfirmDialog, DateField, EmptyState
│   │   ├── dashboard/           # Widget card, chart, widget figure, widget registry, add/settings dialogs, widgets/
│   │   ├── projects/            # Project tiles, project form dialog, roadmap card + chart (savings curve / timeline)
│   │   ├── investments/         # Priority list (drag and drop), purchased list, list item, priority badge,
│   │   │                        # form dialog (create + edit), mark-as-purchased dialog
│   │   ├── inventory/           # Category tiles/dialogs, object list + dialogs, attributes editor, object details
│   │   ├── attachments/         # Document list (per owner), list item, add/edit dialog
│   │   ├── maintenance/         # Maintenance tab: tasks, history, dialogs, receipts, status badge
│   │   ├── costs/               # Cost list, cost/recurring dialogs, receipts, tax export
│   │   ├── finances/            # Shared by costs and income: category field, filters, totals, recurrence fields
│   │   ├── income/              # Income tab (list, filters, totals, due income), income/recurring dialogs, documents
│   │   └── settings/            # Backup/restore and export/import cards + dialogs
│   └── views/                   # DashboardView, SearchView, ProjectsView, ProjectView, FinancesView, InventoryView,
│                                # InventoryCategoryView, HouseholdObjectView, SettingsView,
│                                # settings/ (General, Data, Maintenance)
├── test/                        # Vitest specs mirroring src/, plus architecture.spec.ts (no SQL outside repositories)
└── src-tauri/
    ├── tauri.conf.json          # Window, CSP, bundling, SQL preload
    ├── Cargo.toml
    ├── capabilities/default.json
    ├── migrations/              # Versioned SQL migrations
    ├── icons/                   # Generated from icons/app-icon.svg (`npx tauri icon`)
    └── src/
        ├── main.rs
        ├── lib.rs               # Module list (layers), DATABASE_URL
        ├── app.rs               # Tauri builder: plugins (log, dialog, sql), migrations, commands; startup error dialog
        ├── commands.rs          # Controllers: thin #[tauri::command] wrappers
        ├── error.rs             # CommandResult, error_text
        ├── db.rs                # Shared DB access: live pool, value binding, transactions
        ├── startup.rs           # Text of the startup error dialog
        ├── attachments/         # Document files: copy in, resolve for opening, startup cleanup, set aside
        │   ├── mod.rs           #   service
        │   ├── repository.rs    #   SQL (stored file names)
        │   └── tests.rs
        ├── data_transfer/       # Backup, restore, JSON/CSV export, JSON import
        │   ├── mod.rs           #   service: checks, moving files, messages
        │   ├── repository.rs    #   SQL
        │   ├── paths.rs         #   file names
        │   ├── upgrade.rs       #   brings older JSON exports up to the current schema
        │   └── tests.rs
        ├── tax_export/          # Export for a tax advisor: new folder, receipts copied by id, summary workbook
        │   ├── mod.rs           #   service: plan checks, folder, copying
        │   ├── workbook.rs      #   the .xlsx (rust_xlsxwriter)
        │   └── tests.rs
        ├── migrations.rs
        └── test_support.rs      # Test helpers (temp folders, in-memory database)
```

The frontend follows a controller–service–repository pattern: components → composables (controllers) → services (orchestration) → repositories (SQL) → infrastructure. Validation rules live in value objects (`*Values` classes in `types/`). Oxlint (`.oxlintrc.json`) checks the layers. Add new domains the same way: `types/` → `repositories/<entity>.repository.ts` → `services/<entity>.service.ts` → `composables/use<Entity>.ts` → components/views.

## 10. Known limitations / next steps

- Deletion is permanent. There is no undo or trash.
- Backups and exports don't contain document files yet (see _Backups include documents_ in `PlannedFeatures.md`). Documents and receipts can be opened but not previewed inside the app.
- HomeBase gives no tax advice: categories only group costs and income for the export, without any rules.
- Changing the currency (Settings → General) changes how amounts are shown; it doesn't convert them.
- Error messages from the native (Rust) side, e.g. of a failed backup check, are English only.
- Installers are not code-signed, so Windows SmartScreen will warn on first install.
