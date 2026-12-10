# QuickManage

Internal **GKB Groep** portal and back office for GIS / FME-based tools, built on Laravel 12.

- **Admins** (QuickManage login) manage FME-backed apps, external ("custom") apps, folders, App Gallery categories, page templates, documentation and usage analytics under `/manage/*`.
- **Employees** (Microsoft Entra ID SSO, `@gkbgroep.nl` / `@boonstoppelgroen.nl`) use the **App Gallery** to find and run those apps, plus a set of stand-alone tools hosted in the same codebase: [QuickDataViewer](docs/modules/quickdataviewer.md), Ontvangstloket IW, PBA FMUTA6 indexatie, FME dynamic-URL runner, Legplan Kunstgras, Quicksqan export, DCMR kaart and the Claude [artifact apps](docs/modules/artifact-apps.md) (Eisenhower, Leeghwater).
- **GIS Portaal** (ArcGIS Online login) browses ArcGIS web maps and offers an AI **GIS Assistent** (Anthropic Claude + FME MCP server).

The UI language is Dutch.

| Layer | Technology |
|---|---|
| Backend | PHP 8.2+, Laravel 12 (Laravel 11+/12-style [bootstrap/app.php](bootstrap/app.php), no `Kernel.php`) |
| Auth | `laravel/ui` (e-mail + password), `laravel/socialite` + `socialiteproviders/microsoft-azure` (Entra ID SSO), custom ArcGIS OAuth2 |
| Database | MySQL / MariaDB; sessions, cache and queue use the `database` driver |
| PDF | `barryvdh/laravel-dompdf` (Profielplaatjes API) |
| HTML sanitising | `symfony/html-sanitizer` + [app/Support/SafeHtml.php](app/Support/SafeHtml.php), [DocHtml.php](app/Support/DocHtml.php) |
| Frontend | Blade, Bootstrap 5.2, jQuery, Font Awesome; plain JS / ES modules per feature in [public/js/](public/js/) |
| Maps | OpenLayers + proj4 (EPSG:28992, QuickDataViewer); ArcGIS Maps SDK for JS (GIS Portaal) |
| Asset build | Laravel Mix (webpack) — see [docs/frontend.md](docs/frontend.md). `vite.config.js` is **not** used |

---

## Architecture at a glance

```mermaid
flowchart LR
  B[Browser] --> R[routes/web.php<br/>routes/api.php]
  R --> MW{Middleware}

  MW -->|auth| ADMIN[Back office<br/>/manage/*, /dashboard, /docs]
  MW -->|track.visit + azure.required| PUB[App Gallery, FME app runner,<br/>QDV, PBA, Ontvangstloket,<br/>FmeRunDynamicURL, Legplan, Quicksqan]
  MW -->|azure.required| PRX[FME proxy APIs,<br/>artifact apps]
  MW -->|auth + arcgis.required| GIS[GIS Portaal / testAI]
  MW -->|api - no session| API[Profielplaatjes API]

  ADMIN --> DB[(MySQL)]
  PUB --> DB
  PUB --> FMEP[FmeProxyController &<br/>feature proxies]
  PRX --> FMEP
  FMEP -->|server-side tokens| FME[FME Flow / FME Cloud]
  PRX --> JSON[(storage/app/private/<br/>artifact-apps/*.json)]
  GIS --> AGOL[ArcGIS Online]
  GIS --> CL[Anthropic Claude<br/>+ FME MCP server]
  GIS --> OLL[Ollama gemma3:12b<br/>local, testAI only]
  API --> PDF[dompdf → ZIP on disk]
```

Key principles:

- **Classic Laravel MVC with thin controllers.** Inline `$request->validate()`, Eloquent, Blade. Services only where needed ([ProfielPlaatjeService](app/Services/ProfielPlaatjeService.php), [ArtifactApps/](app/Services/ArtifactApps/)).
- **Three independent login mechanisms**: QuickManage (`auth`), Microsoft SSO (`azure.required`, which also admits QuickManage users) and ArcGIS OAuth (`arcgis.required`).
- **Secrets stay server-side.** The browser never sees FME, ArcGIS client or Anthropic credentials; every FME call goes through a Laravel proxy. Per-app FME tokens are stored encrypted (`Crypt`, bound to `APP_KEY`).
- **Analytics** via a `visitor_id` cookie, a JS heartbeat and the `track.visit` middleware (`user_analytics` live state + `analytic_reports` page views).

Full write-up: [docs/architecture.md](docs/architecture.md).

---

## Requirements

- PHP **8.2+** with `pdo_mysql`, `mbstring`, `openssl`, `curl`, `zip`, `fileinfo`, `gd`
- Composer 2.x, Node.js **18+** and npm
- **MySQL / MariaDB** (some migrations use MySQL-only SQL, so SQLite is not supported for running the app)
- Optional, per module:
  - FME Flow access + tokens (FME apps, QuickDataViewer GDB/DWG conversion, Ontvangstloket, PBA, FmeRunDynamicURL)
  - Microsoft Entra ID app registration (end-user SSO)
  - ArcGIS Online OAuth app (GIS Portaal, testAI)
  - Anthropic API key (GIS Assistent)
  - Local [Ollama](https://ollama.com) on `127.0.0.1:11434` with `gemma3:12b` (experimental `/testAI` only)

---

## Install & run

```powershell
git clone <repo> QuickManage
cd QuickManage
composer install
npm install
copy .env.example .env
php artisan key:generate
# Configure DB_* (MySQL) and the integration env vars (see below), then:
php artisan migrate
php artisan storage:link   # required: logos, thumbnails and profile images are served from /storage
npm run dev                # build assets (or: npm run watch)
php artisan serve          # http://127.0.0.1:8000
```

- `php artisan migrate` creates **all** tables used by the code. The `2025_01_01_*` feature-table migrations were reverse-engineered from the production schema and are guarded with `Schema::hasTable` / `hasColumn`, so they are safe on existing databases. Application data is not seeded.
- Registration is disabled (`Auth::routes(['register' => false])`). Create a back-office user with `php artisan tinker` and give it a `uniqid` UUID — see [docs/DEVELOPER_HANDOVER.md](docs/DEVELOPER_HANDOVER.md#logging-in).

### npm scripts

| Script | Purpose |
|---|---|
| `npm run dev` | One-off dev build via Laravel Mix |
| `npm run watch` | Rebuild on change + BrowserSync proxy of `http://127.0.0.1:8000` |
| `npm run hot` | HMR-style watch |
| `npm run prod` | Production build (minified) |

Compiled CSS in `public/css` is committed; feature JavaScript in `public/js/<feature>/` is **not** bundled and is edited directly.

### Tests & tooling

```powershell
php artisan test
php artisan route:list --except-vendor   # authoritative route table
php artisan pail                         # tail logs
```

Tests run on in-memory SQLite ([phpunit.xml](phpunit.xml)). Because the full migration set contains MySQL-only SQL, feature tests migrate only the files they need via `Artisan::call('migrate', ['--path' => [...]])` instead of `RefreshDatabase` — see [tests/Feature/DocumentationTest.php](tests/Feature/DocumentationTest.php).

Health checks: `GET /ping` → `pong` (used by FME HTTPCaller) and `GET /up`.

---

## Environment variables

Standard Laravel keys (`APP_*`, `DB_*`, `SESSION_*`, `MAIL_*`, …) plus the integration keys read by [config/services.php](config/services.php) and [config/artifact_apps.php](config/artifact_apps.php):

| Variable | Used by | Notes |
|---|---|---|
| `APP_KEY` | Laravel, `apps.wsp_token` | **Also decrypts the per-app FME tokens** — never rotate without re-encrypting them |
| `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID`, `AZURE_REDIRECT_URI` | [AzureAuthController](app/Http/Controllers/Auth/AzureAuthController.php) | Entra ID SSO |
| `AZURE_ALLOWED_DOMAIN` | [RequireAzureLogin](app/Http/Middleware/RequireAzureLogin.php) | Comma-separated e-mail domains (default `gkbgroep.nl`) |
| `ARCGIS_PORTAL`, `ARCGIS_CLIENT_ID`, `ARCGIS_CLIENT_SECRET`, `ARCGIS_REDIRECT_URI` | [GISPortaalController](app/Http/Controllers/GISPortaalController.php), [AIController](app/Http/Controllers/AIController.php) | Redirect URI must match the ArcGIS app (`…/oauth-callback`) |
| `ARCGIS_QUICKSQAN_EXPERIENCE_ID` | [QuicksqanController](app/Http/Controllers/QuicksqanController.php) | ArcGIS Experience embedded at `/exporteerquicksqan` |
| `FME_BASE_URL`, `FME_RUN_TIMEOUT` | [FmeProxyController](app/Http/Controllers/FmeProxyController.php) and feature proxies | FME Flow host (default `https://fme.gkbgroep.nl`), run timeout in seconds (default 180) |
| `FME_SERVER_TOKEN` | FME app-create browser, QuickDataViewer, Ontvangstloket, FmeRunDynamicURL | Shared server-side `fmetoken` |
| `FME_SERVER_URL`, `FME_DWG_SERVER_URL` | [QuickDataViewerController](app/Http/Controllers/QuickDataViewerController.php) | GDB→GPKG and DWG→GPKG workspace URLs |
| `FME_PBA_TOKEN`, `FME_PBA_INDEXATIE_URL`, `FME_PBA_DOWNLOAD_TOKEN`, `FME_PBA_DOWNLOAD_URL` | [PBA_IWController](app/Http/Controllers/PBA_IWController.php) | PBA FMUTA6 indexatie API and Excel export |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | [GISAssistentController](app/Http/Controllers/GISAssistentController.php) | Default model `claude-sonnet-4-6` |
| `FME_MCP_URL` | GIS Assistent | FME MCP server exposed to Claude |
| `ARTIFACT_APPS_STORAGE` | [config/artifact_apps.php](config/artifact_apps.php) | JSON data folder (default `storage/app/private/artifact-apps`) |

`.env` and `.env-server` contain real secrets and are git-ignored — never commit them. Details: [docs/integrations.md](docs/integrations.md), [docs/DEVELOPER_HANDOVER.md §10](docs/DEVELOPER_HANDOVER.md#10-configuration-environment-variables).

---

## Feature map

| Feature | Access | Controller | Client code | Docs |
|---|---|---|---|---|
| FME-backed apps (create/edit + runner) | `auth` / `azure.required` | [AppsController](app/Http/Controllers/AppsController.php), [FmeProxyController](app/Http/Controllers/FmeProxyController.php) | [public/js/HTMLPage/](public/js/HTMLPage/) | [modules/apps.md](docs/modules/apps.md) |
| Custom (external URL) apps | `auth` | [CustomAppsController](app/Http/Controllers/CustomAppsController.php) | [public/js/custom_app/](public/js/custom_app/) | [modules/custom-apps.md](docs/modules/custom-apps.md) |
| App Gallery (public + admin) | `azure.required` / `auth` | [AppGalleryController](app/Http/Controllers/AppGalleryController.php) | [public/js/app_gallery/](public/js/app_gallery/) | [modules/app-gallery.md](docs/modules/app-gallery.md) |
| Folders | `auth` | [FoldersController](app/Http/Controllers/FoldersController.php) | — | [modules/folders.md](docs/modules/folders.md) |
| Page templates | `auth` | [TemplatesController](app/Http/Controllers/TemplatesController.php) | — | [modules/templates.md](docs/modules/templates.md) |
| Settings (App Gallery title, description, footer) | `auth` | [SettingsController](app/Http/Controllers/SettingsController.php) | — | — |
| Dashboard & analytics (live visitors, weekly app views) | `auth` | [DashboardController](app/Http/Controllers/DashboardController.php), [AnalyticsController](app/Http/Controllers/AnalyticsController.php) | [public/js/visitor-heartbeat.js](public/js/visitor-heartbeat.js) | [DEVELOPER_HANDOVER §8.6](docs/DEVELOPER_HANDOVER.md#86-analytics-live-usage) |
| Documentation (`/docs` + CMS) | `auth` | [DOCSController](app/Http/Controllers/DOCSController.php) | [public/js/documentation/](public/js/documentation/) | [modules/documentation.md](docs/modules/documentation.md) |
| QuickDataViewer (geo files) | `azure.required` | [QuickDataViewerController](app/Http/Controllers/QuickDataViewerController.php) | [public/js/quickdataviewer/](public/js/quickdataviewer/) | [modules/quickdataviewer.md](docs/modules/quickdataviewer.md) |
| Ontvangstloket IW | `azure.required` | [Ontvangstloket_IWController](app/Http/Controllers/Ontvangstloket_IWController.php) | [public/js/ontvangstloket_iw/](public/js/ontvangstloket_iw/) | [DEVELOPER_HANDOVER §8.8](docs/DEVELOPER_HANDOVER.md#88-ontvangstloket-iw--pba-fmuta6-indexatie) |
| PBA FMUTA6 week-indexatie | `azure.required` | [PBA_IWController](app/Http/Controllers/PBA_IWController.php) | [public/js/PBA_FMUTA6/](public/js/PBA_FMUTA6/) | idem |
| FME dynamic-URL runner (`/FmeRunDynamicURL`) | `azure.required` | [FmeAppRunningCustomWorkspace](app/Http/Controllers/FmeAppRunningCustomWorkspace.php) | [public/js/fme_running_custom_workspace/](public/js/fme_running_custom_workspace/) | idem |
| Legplan Kunstgras (`/LegplanKunstgras`) | `azure.required` | [CustomAppsController](app/Http/Controllers/CustomAppsController.php) | [resources/claude_apps/Legplan_kunstgras_app/](resources/claude_apps/Legplan_kunstgras_app/) | [README](resources/claude_apps/Legplan_kunstgras_app/README.md) |
| GKB Bodemkwaliteitskaart (`/GKB-Bodemkwaliteitskaart`) | `azure.required` | [CustomAppsController](app/Http/Controllers/CustomAppsController.php), [AgolAppTokenService](app/Services/AgolAppTokenService.php) | [public/js/GKB - Bodemkwaliteitskaart/](<public/js/GKB - Bodemkwaliteitskaart/>) (Experience Builder export, iframe) | — |
| Quicksqan export (`/exporteerquicksqan`) | `azure.required` | [QuicksqanController](app/Http/Controllers/QuicksqanController.php) | ArcGIS Experience (iframe) | — |
| DCMR kaart (`/DCMR-Kaart`) | public | [CustomAppsController](app/Http/Controllers/CustomAppsController.php) | DCMR WebGIS (iframe) | — |
| Claude artifact apps (`/eisenhower`, `/leeghwater`) | `azure.required` | [ArtifactAppController](app/Http/Controllers/ArtifactAppController.php) | [resources/claude_apps/](resources/claude_apps/), [public/js/artifact-apps/](public/js/artifact-apps/) | [modules/artifact-apps.md](docs/modules/artifact-apps.md) |
| GIS Portaal + GIS Assistent | `auth` + `arcgis.required` | [GISPortaalController](app/Http/Controllers/GISPortaalController.php), [GISAssistentController](app/Http/Controllers/GISAssistentController.php) | [public/js/gisportaal/](public/js/gisportaal/) | [DEVELOPER_HANDOVER §8.10](docs/DEVELOPER_HANDOVER.md#810-gis-portaal--gis-assistent) |
| AI NL→WHERE (`/testAI`, experimental) | `auth` + `arcgis.required` | [AIController](app/Http/Controllers/AIController.php) | — | [modules/ai.md](docs/modules/ai.md) |
| Profielplaatjes API (`/api/profielplaatjes/*`) | none (called by FME) | [Api/ProfielplaatjeApiController](app/Http/Controllers/Api/ProfielplaatjeApiController.php) | — | [DEVELOPER_HANDOVER §8.12](docs/DEVELOPER_HANDOVER.md#812-profielplaatjes-api) |
| Auth (login, password reset, Entra ID SSO, ArcGIS OAuth) | — | [app/Http/Controllers/Auth/](app/Http/Controllers/Auth/) | — | [modules/auth.md](docs/modules/auth.md) |

---

## Documentation index

- **[docs/DEVELOPER_HANDOVER.md](docs/DEVELOPER_HANDOVER.md) — start here when taking over the project** (modules, auth, config, deployment and known issues)
- [docs/architecture.md](docs/architecture.md) — layering, request lifecycle, middleware, auth & session state, storage, security boundaries
- [docs/routes.md](docs/routes.md) — route table by middleware group
- [docs/data-model.md](docs/data-model.md) — models, fields, relationships
- [docs/frontend.md](docs/frontend.md) — build pipeline, SCSS→CSS mapping, layouts, view structure
- [docs/integrations.md](docs/integrations.md) — FME Flow, ArcGIS, Entra ID, Anthropic, Ollama, Mail
- [docs/conventions.md](docs/conventions.md) — code patterns in use across the app
- [docs/known-issues.md](docs/known-issues.md) — security flags, dead code, schema quirks
- [docs/modules/](docs/modules/) — per-feature reference
