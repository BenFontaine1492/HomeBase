# Research Topics

Items that are not ready to implement: they need research, accounts, hardware or a decision first. When one is ready, refine it and move it to `PlannedFeatures.md`.

- **The number is the priority.** Refer to other items by name, never by number.
- Items here are not picked up by the daily feature workflow.

Effort: **S** = hours, **M** = a few days, **L** = a week or more.

---

## 1. Distribution (M)

- Builds on the release workflow (`.github/workflows/release.yml`), which builds Windows and Linux installers.
- Code signing for Windows installers (avoids SmartScreen warnings).
- Auto-updates via `tauri-plugin-updater`. This needs an update server and internet, so it must be optional.
- macOS builds: see _macOS builds_.

---

## 2. macOS builds (S–M)

Builds on the release workflow (`.github/workflows/release.yml`), which builds Windows and Linux installers only.

- Add `macos-latest` to the release workflow's matrix with `args: --target universal-apple-darwin` (one `.dmg` for Intel and Apple Silicon Macs). This needs both Rust targets installed in that job (`aarch64-apple-darwin`, `x86_64-apple-darwin`).
- Signing: without it, macOS blocks the app ("unidentified developer" / "damaged"). At minimum, use ad-hoc signing (`bundle.macOS.signingIdentity: "-"`) so users can allow the app in System Settings → Privacy & Security. Proper signing + notarization needs an Apple Developer account ($99/year), with the certificate and credentials stored as GitHub secrets. This ties in with code signing (see _Distribution_).
- Check the macOS paths in the docs (database: `~/Library/Application Support/com.homebase.desktop/`, logs: `~/Library/Logs/com.homebase.desktop`).
- Test the built app on a real Mac before publishing a release that includes it.
- Optional: add `macos-latest` to the CI test matrix too.

---

## 3. Faster CI pipelines (S–M)

Research first, then change the workflows. On Linux, `.github/workflows/ci.yml` (`rust unit-test (ubuntu-24.04)`) spends 5–15 min just installing the system libraries Tauri needs (`apt-get install libwebkit2gtk-4.1-dev …`). That job is set as optional (not a required check) on GitHub, so merges don't wait for it. `release.yml` still runs it before building.

- **Already tried, made the Linux job fail:** caching the packages with `awalsh128/cache-apt-pkgs-action`, a shorter package list (`libwebkit2gtk-4.1-dev libxdo-dev libssl-dev`, `--no-install-recommends`), and turning off the `man-db` index rebuild. These were reverted. Find out why it failed before trying any of them again.
- **Ideas to research:** a prebuilt container image with the libraries (`container:` on the job, built once and stored in GHCR); a faster apt mirror or a `.deb` cache we write ourselves; `sccache`, or a better `Swatinem/rust-cache` setup (cache hit rate, `cache-on-failure`); fewer or lighter jobs (e.g. Linux Rust tests only in `release.yml`, `npx vite build` shared through an artifact); `cargo-nextest`.
- Measure every step's time before and after (from the job logs), and keep the 100% coverage gates and the release checks working as they do now.

---

## 4. Smart home device integration (L)

**Status:** out of scope for now (decided 2026-11-28). The findings below are the starting point when it is picked up again.

**Goal:** HomeBase as its own device manager, **without Home Assistant**: the user installs HomeBase, it finds smart devices in the home network and controls them. First target: the bathroom heater; later lights and other devices. Where possible, link devices to inventory objects.

**Network basics**

- HomeBase never joins or provisions a Wi-Fi network. The PC is already in the home network; the app only opens outgoing connections to LAN addresses (e.g. `192.168.178.54`). Getting a device into the Wi-Fi stays with the vendor app.
- Discovery = listening for the announcements devices send (Tuya UDP broadcasts on ports 6666/6667, mDNS, SSDP). Listening may trigger a Windows Firewall prompt ("allow on private networks"); explain it in the UI.
- Blockers to document: guest Wi-Fi / client isolation, separate VLANs. macOS needs the Local Network permission (see _macOS builds_).
- Requests are made in Rust (`reqwest` + rustls agreed), so the CSP stays offline-only. Not `tauri-plugin-http`: its URL scopes are fixed at build time, device addresses are not.

**No universal protocol:** every brand speaks its own language, so one adapter per brand/protocol behind a common device model (switch, heater/thermostat, light, sensor, vacuum).

**Tuya findings (the heater)**

- Tuya is a white-label Wi-Fi/cloud platform used by thousands of brands; the Smart Life app is Tuya's own. The heater is a Tuya device: `python -m tinytuya scan` found it offline by its broadcast, protocol **3.3** (the simplest version: AES-128-ECB + CRC32, no session handshake; 3.4/3.5 add a session key / AES-GCM).
- Discovery works offline, but **control needs the per-device local key**, which only Tuya's cloud hands out (Smart Life gets it invisibly during pairing; it changes when the device is re-paired).
- Ways to get the key: a Tuya developer account (`tinytuya wizard`, too technical for normal users); QR-code login with the Smart Life app (easy, used by Home Assistant and tuya-local, but with a client ID registered for Home Assistant; unclear whether HomeBase could get its own, using another's would break Tuya's terms); re-flashing the device (experts only).
- So Tuya can't be "install and go" for normal users.

**Better fits for normal users:** brands with open local APIs (Shelly, ESPHome, Tasmota, WLED, Hue bridge, FRITZ!DECT via the FRITZ!Box); long-term Matter (pairing code on the device, no cloud; a Matter controller is a large project of its own).

**Suggested order when picked up**

1. Research: Tuya QR-code login (terms, own client ID) and how realistic a Matter controller is.
2. Tuya 3.3 adapter with a pasted local key (developer path; proves the architecture with the real heater: discovery, device list, on/off, temperature).
3. Shelly as the first adapter that works for anyone.

**Architecture sketch**

- Rust `src-tauri/src/smart_home/`: discovery, adapters (e.g. `adapters/tuya/`: framing, crypto, data point mapping), the device model; commands to discover, read state and run an action. Same layers as elsewhere.
- Tuya device functions are numbered data points (DPs), e.g. power, target temperature, current temperature; the numbers vary by model, so a per-category mapping plus a raw fallback.
- Frontend: `smart-home.repository.ts` → service → `useSmartHome.ts` → devices view; later a dashboard widget (see "Adding a dashboard widget" in AGENTS.md).
- Table `smart_home_devices` (adapter, device id, name, last address, optional household object link). Device keys in the OS credential store (`keyring`), **never** in SQLite (so not in backups or exports).
- Polling while the devices view is open (every 15–30 s + refresh); local network only.
- New crates to discuss then: `reqwest` + rustls, `keyring`, small pure-Rust crypto crates (`aes`, `md-5`, `hmac`, `sha2`), `mdns-sd`. Mind the heavy-build limit (`CARGO_BUILD_JOBS=2`).

---

## 5. Garden monitoring: plant sensors (L)

**Goal:** track the growing conditions of garden plants (soil moisture, soil and air temperature, humidity, later light and rain) and keep their history in HomeBase, also for the hours the PC is off. Read-only; watering is _Automated irrigation_.

**Hardware (proposed 2026-12-02, nothing bought yet)**

- **Sensors:** Ecowitt / Froggit (both Fine Offset): gateway GW1100 / GW2000 or Froggit DP1500 (868 MHz radio, local HTTP JSON API, `get_livedata_info`), soil moisture sensors WH51 / DP100 (capacitive, 1 AA for 1–2 years, up to 8 per gateway, about 20 € each), optionally WH31 / DP50 for air. Calibrate each sensor once (dry soil, water). Alternative: ESP32 + ESPHome with capacitive sensors (DIY).
- **Collector:** MikroTik hAP be³ Media (ARM64, 4 cores, 2 GB RAM, 512 MB NAND, 3 USB ports, RouterOS 7 `container` package; "coming soon" as of 2026-12-02). It runs a small container all the time, so readings are kept while the PC is off.

**Why a collector:** HomeBase runs only while the PC is on, so it can't keep a history on its own. This is not a server inside HomeBase: HomeBase stays a client that pulls from a device in the LAN, like the gateway itself. Confirm with the user that this fits the "no servers" rule.

**Collector (own small program, e.g. `collector/` in this repo)**

- Receives the gateway's data: the Ecowitt gateway can push to a custom server ("Customized" upload, Ecowitt protocol, HTTP POST every N seconds), so no polling is needed; or it polls `get_livedata_info`.
- Stores readings in SQLite on a **USB drive, not the router's NAND** (MikroTik advises against container volumes on built-in storage; flash wear). Keeps e.g. a year, then thins out to hourly values.
- Offers one read endpoint for HomeBase, e.g. `GET /readings?since=<timestamp>` (JSON, LAN only, firewalled to the home network; a shared token if needed). Small static binary (Rust, `aarch64-unknown-linux-musl`) or a ready-made image; decide then.
- Router setup to document: enable containers with `/system/device-mode/update container=yes` (needs a press of the reset button), container network, memory limit (`memory-high`), USB drive as volume. Treat the container as untrusted network-wise (only the gateway and the PCs may reach it).

**HomeBase side**

- Plants are household objects (e.g. category "Garden"); a sensor (gateway channel) is linked to an object. Target ranges (e.g. moisture 30–60 %) as attributes or a small settings table; decide then.
- Rust: an `ecowitt`/collector adapter under `src-tauri/src/smart_home/` (see _Smart home device integration_ for the layers and `reqwest` + rustls). Sync on start and while open: fetch everything since the last stored reading, write it in one transaction.
- Child table `sensor_readings` (`household_object_id … ON DELETE CASCADE`, metric with `CHECK … IN (…)`, value as integer in a fixed unit, e.g. tenths of %/°C, `measured_at`), UNIQUE (object, metric, `measured_at`) so a re-sync adds nothing twice. Plus the sensor link table. Register in `reloadObjectChildren()`.
- Fallback without the collector: read live values directly from the gateway while HomeBase is open (gaps otherwise).
- UI: values and a history chart on the object; dashboard widget "Soil moisture" (one series per plant, via `DashboardChart`), a warning when a plant is outside its range.
- Mind the export size: readings can grow large (8 sensors × 1 per minute ≈ 4 M rows/year); store e.g. every 5–15 min, or aggregate.

**Suggested order:** buy gateway + 2–3 sensors and check the readings in the vendor app → HomeBase reads the gateway live (adapter, table, chart) → collector on the router + sync.

---

## 6. Automated irrigation (L)

**Status:** after _Garden monitoring_; the readings must be trusted first.

- **The watering logic must run on a device, never only in HomeBase** (the PC is often off). HomeBase shows the state, changes thresholds and schedules, and starts or stops watering by hand.
- Options: Shelly 1 Gen3 (12 V DC; Plus 1 is discontinued) switching a 12/24 V solenoid valve, with a Shelly script that reads the soil moisture (from the gateway or the collector) and waters below a threshold; or an ESP32 with ESPHome and the logic on the device; or the collector on the router decides and switches the Shelly. Avoid the Ecowitt WFC01: its automation needs Ecowitt's cloud.
- Safety: valve "normally closed", maximum run time per watering, no watering when it rains or freezes, a log of every watering (stored like the readings).
- Hardware outside: 12/24 V only in the garden (power supply in an IP65 box), pressure reducer, filter, drip line, backflow prevention; drain before frost.

---

## 7. Inventory list for household insurance (M)

**Status:** needs refinement with the user (2026-12-11).

Idea: export the inventory (objects with purchase date, price, manufacturer, model, serial number, location and their receipts) for the household contents insurance (Hausratversicherung), e.g. after a theft, fire or water damage, or to check the insured sum.

- To refine: which objects (all, a category, a room/location), the format (Excel, PDF, a folder with receipts like the export for a tax advisor), the current value vs. the purchase price, and whether a total "value of the household" belongs on the dashboard.
- Could reuse the folder approach of the tax export (`types/tax-export.ts` plan, Rust carries it out).

---

## 8. Import bank statements from Sparkasse (L)

**Status:** after the features in `PlannedFeatures.md` are done (decided 2026-12-11).

Idea: import the account statements of a Sparkasse account as costs and income instead of typing them.

- Research: which export formats Sparkasse online banking offers (CSV-CAMT, CAMT.052/053 XML, MT940) and which is the most stable; the columns and encodings; sample files (anonymised) from the user.
- Then: a mapping step (date, amount, payee, purpose → cost or income, category suggestions from earlier entries with the same payee), duplicates detected on re-import, matching to recurring costs and income so they are recorded instead of added twice.
- Offline only: files picked with the dialog, no banking API (FinTS/HBCI would need online access and credentials).
