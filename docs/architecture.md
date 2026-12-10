# Architecture

Classic Laravel 12 MVC with a few app-specific conventions worth knowing before you touch the code.
For a module-by-module walkthrough see [DEVELOPER_HANDOVER.md](DEVELOPER_HANDOVER.md).

## System overview

```mermaid
flowchart LR
  subgraph Clients
    ADM[Admin<br/>QuickManage login]
    EMP[Employee<br/>Microsoft SSO]
    GISU[GIS user<br/>ArcGIS login]
    FMEC[FME workspace<br/>HTTPCaller]
  end

  subgraph QuickManage [QuickManage - Laravel 12]
    WEB[routes/web.php]
    APIR[routes/api.php]
    MW{Middleware}
    CTRL[Controllers]
    SVC[Services<br/>ProfielPlaatje, ArtifactApps]
    MOD[Eloquent models]
    VIEW[Blade views +<br/>public/js per feature]
  end

  ADM --> WEB
  EMP --> WEB
  GISU --> WEB
  FMEC --> APIR
  WEB --> MW --> CTRL
  APIR --> CTRL
  CTRL --> SVC
  CTRL --> MOD --> DB[(MySQL)]
  CTRL --> VIEW
  CTRL --> DISK[(storage/app)]

  CTRL -->|fmetoken, server-side| FME[FME Flow<br/>fme.gkbgroep.nl]
  CTRL -->|FME_PBA_TOKEN| FMECL[FME Cloud]
  CTRL -->|OAuth2| ENTRA[Microsoft Entra ID]
  CTRL -->|OAuth2| AGOL[ArcGIS Online]
  CTRL -->|Messages API + MCP| CLAUDE[Anthropic Claude]
  CLAUDE -->|MCP| FMEMCP[FME MCP server]
  CTRL -->|/api/chat| OLL[Ollama - local]
```

## Layering

```
Browser ──► routes/web.php ──► Middleware ──► Controller ──┬──► Eloquent Model ──► MySQL
FME     ──► routes/api.php ──────────────────►            ├──► Service (PDF/ZIP, JSON document store)
                                                           ├──► Laravel HTTP client ──► FME / ArcGIS / Claude
                                                           └──► Blade View (+ public/js/<feature>/)
```

- **Routing**: [routes/web.php](../routes/web.php) holds almost every route, including the JSON endpoints used by the
  front-end (session + CSRF protected). [routes/api.php](../routes/api.php) only contains the stateless Profielplaatjes API
  (`/api/profielplaatjes/*`, no session/CSRF). Note: `/manage/quickdataviewer` and `/api/quickdataviewer/*` are **web**
  routes despite their prefixes.
- **Controllers**: one per feature, thin. Inline `$request->validate()` + Eloquent + view or JSON response.
- **Services**: only where logic is reused or non-trivial —
  [ProfielPlaatjeService](../app/Services/ProfielPlaatjeService.php) (dompdf) and
  [ArtifactApps/](../app/Services/ArtifactApps/) ([ArtifactPageBuilder](../app/Services/ArtifactApps/ArtifactPageBuilder.php),
  [JsonDocumentStore](../app/Services/ArtifactApps/JsonDocumentStore.php)). Helpers live in [app/Support/](../app/Support/)
  (`SafeHtml`, `DocHtml`, `ZipWriter`).
- **Models**: [app/Models/](../app/Models/) — see [data-model.md](data-model.md). Newer models
  (`AnalyticReport`, `DocSubject`, `DocSubjectContent`) use `$fillable`; older ones mostly assign attributes one by one.
- **Views**: Blade, per feature under [resources/views/pages/](../resources/views/pages/) (back office),
  [resources/views/custom_apps/](../resources/views/custom_apps/) (stand-alone tools) and
  [resources/views/documentation/](../resources/views/documentation/). Shared navigation in
  [resources/views/includes/menu.blade.php](../resources/views/includes/menu.blade.php).
- **Frontend**: SCSS in [resources/sass/](../resources/sass/) is compiled by Laravel Mix to [public/css/](../public/css/);
  feature JavaScript is hand-written, unbundled, in [public/js/&lt;feature&gt;/](../public/js/). Self-contained Claude-built
  apps live in [resources/claude_apps/](../resources/claude_apps/). See [frontend.md](frontend.md).

## Request lifecycle

1. [bootstrap/app.php](../bootstrap/app.php) configures routing (`web`, `api`, `console`, health `/up`), middleware and
   exception handling — there is no `Http/Kernel.php` or `Exceptions/Handler.php`.
2. Every `web` request passes [SetVisitorIdCookie](../app/Http/Middleware/SetVisitorIdCookie.php) (appended to the `web`
   group), which sets a 1-year `visitor_id` UUID cookie for analytics.
3. The route's middleware decides who may enter (see below), then the controller action runs.

### Middleware

| Alias / registration | Class | Purpose |
|---|---|---|
| appended to `web` | [SetVisitorIdCookie](../app/Http/Middleware/SetVisitorIdCookie.php) | `visitor_id` cookie |
| `auth` | Laravel | QuickManage (back-office) login |
| `azure.required` | [RequireAzureLogin](../app/Http/Middleware/RequireAzureLogin.php) | Passes when logged in to QuickManage **or** an SSO session with an allowed e-mail domain exists. Browser requests are redirected to Microsoft; JSON/XHR requests get a `401` JSON. A disallowed domain gets a 403 page |
| `arcgis.required` | [RequireArcgisLogin](../app/Http/Middleware/RequireArcgisLogin.php) | Requires a non-expired ArcGIS token in the session (always combined with `auth`) |
| `track.visit` | [TrackPageVisit](../app/Http/Middleware/TrackPageVisit.php) | Upserts the visitor's `user_analytics` heartbeat row and, after a successful GET, inserts an `analytic_reports` row for `/apps/view/{hash_id}` or any page in `AnalyticReport::TRACKED_PAGES`. Failures are logged, never thrown |
| `throttle:10,1` | Laravel | Rate limit on AI endpoints |

### Route groups

| Middleware | Routes |
|---|---|
| none | `/`, `/ping`, `/up`, `Auth::routes()` (login, password reset, e-mail verification; registration disabled), `/auth/azure/*`, `/arcgis/loginAGOL`, `/oauth-callback`, `/DCMR-Kaart`, `/api/profielplaatjes/*` |
| `auth` | `/dashboard*`, `/manage/*` back office (apps, custom apps, App Gallery categories, folders, templates, profile, analytics, accounts, settings, documentation CMS), `/manage/fme/*` FME browser, `/docs` |
| `track.visit` + `azure.required` | `/app-gallery/*`, `/apps/view/{unique}`, `/apps/{unique}/fme/*`, `/visit-heartbeat`, `/manage/quickdataviewer`, `/api/quickdataviewer/*`, `/PBA-FMUTA6-VerwerkWeekIndexatie`, `/Ontvangstloket-IW`, `/exporteerquicksqan`, `/FmeRunDynamicURL`, `/LegplanKunstgras`, `/GKB-Bodemkwaliteitskaart` |
| `azure.required` | Feature proxy APIs (`/PBA-FMUTA6-VerwerkWeekIndexatie/api/*`, `/Ontvangstloket-IW/api/*`, `/FmeRunDynamicURL/api/*`), Legplan static files, artifact apps `/<slug>/*` from [config/artifact_apps.php](../config/artifact_apps.php) |
| `auth` + `arcgis.required` | `/gisportaal*`, `POST /gisportaal/assistant` (+ `throttle:10,1`), `/testAI`, `POST /logoutAGOL` |
| `auth` + `throttle:10,1` | `POST /ai/nl2where`, `GET /ai/nl2where-stream` |

Proxy APIs deliberately omit `track.visit` so XHR calls don't count as page views. Full table: [routes.md](routes.md)
or `php artisan route:list --except-vendor`.

## Authentication & session state

Three **independent** login mechanisms:

| Mechanism | Who | State | Logout |
|---|---|---|---|
| QuickManage (`laravel/ui`, e-mail + password) | Admins | Laravel `auth` session + `users` table | `POST /logout` |
| Microsoft Entra ID SSO (Socialite `azure`, [AzureAuthController](../app/Http/Controllers/Auth/AzureAuthController.php)) | Employees in `AZURE_ALLOWED_DOMAIN` | Session `azure.user` = `{id, name, email}` — no DB user | `POST /auth/azure/logout` |
| ArcGIS Online OAuth2 ([GISPortaalController::callback](../app/Http/Controllers/GISPortaalController.php)) | GIS Portaal / testAI users | Session `arcgis.access_token`, `arcgis.expires_in`, `arcgis.expires_at`, `arcgis.username` | `POST /logoutAGOL` |

Other session state:

- **Folder context**: [FoldersController@show](../app/Http/Controllers/FoldersController.php) writes `folder_id` /
  `folder_name` / `folder_url`; `AppsController@store` and `CustomAppsController@store` read `session('folder_id')`.
  Creating an app without first opening a folder leaves `folder_id = null`.
- **Ontvangstloket**: the uploaded source file and FME `submitTarget` are kept in the session between `upload`, `run`
  and `submit`, so the browser cannot redirect the FME call.

Details: [modules/auth.md](modules/auth.md).

## Security boundaries

- **FME tokens never reach the browser.** All FME traffic goes through Laravel:
  [FmeProxyController](../app/Http/Controllers/FmeProxyController.php) (app runner + back-office FME browser),
  [QuickDataViewerController](../app/Http/Controllers/QuickDataViewerController.php),
  [Ontvangstloket_IWController](../app/Http/Controllers/Ontvangstloket_IWController.php),
  [PBA_IWController](../app/Http/Controllers/PBA_IWController.php) and
  [FmeAppRunningCustomWorkspace](../app/Http/Controllers/FmeAppRunningCustomWorkspace.php).
- **Per-app tokens** (`apps.wsp_token`) are encrypted with `Crypt::encryptString` (bound to `APP_KEY`) and hidden from
  serialisation (`App::$hidden`). For the app runner, repository / workspace / service are read from the DB, never from
  the request. Exception: `/FmeRunDynamicURL` takes repository and workspace from the URL by design.
- **Uploads** are validated (`max:512000` KB per file for FME-bound uploads; images `image|mimes:jpeg,png,gif,webp|max:2048`)
  and stored under a server-chosen name/extension. `PostTooLargeException` renders a friendly 413.
- **User-supplied HTML** (app descriptions, documentation) is rendered through
  [SafeHtml](../app/Support/SafeHtml.php) / [DocHtml](../app/Support/DocHtml.php) allow-lists.
- **Authorisation**: no Gates or Policies. Ownership checks are inline (e.g.
  [ProfileController](../app/Http/Controllers/ProfileController.php) compares `Auth::user()->uniqid` and `abort(403)`).
  Every logged-in QuickManage user can use the whole back office.

## Identifiers

Routes bind `{unique}` to a public identifier, not the primary key:

| Table | Public ID column |
|---|---|
| `apps` | `hash_id` (UUID) |
| `custom_apps` | `uniqid` (UUID) |
| `app_categories` | `uniqid` (random 12 chars) |
| `folders` | `uniqid` (UUID) |
| `users` | `uniqid` (UUID) |
| `doc_subjects`, `doc_subjects_content` | `uniqid` (UUID, set in the model; routes use `whereUuid`) |
| `templates` | primary key `id` (no public ID) |

Feature tables use signed `INT` primary keys; new foreign keys to them must use `$table->integer()`, not `foreignId()`.

## Storage

| Where | What |
|---|---|
| MySQL | Feature tables, `user_analytics`, `analytic_reports`, documentation; Laravel `sessions`, `cache`, `jobs` (database drivers) |
| `storage/app/public/` (served at `/storage`, needs `php artisan storage:link`) | `app_thumbnails/`, `custom_app_thumbnails/`, `template_images/`, `profile_images/`, logos — the DB stores only the **file name** |
| `storage/app/private/artifact-apps/<slug>/` | `database.json` + `assets/` of the artifact apps (file lock + atomic replace) — **live data, back it up** |
| `storage/app/profielplaatjes/` | Generated Profielplaatjes ZIPs (temporary) |

## Exception handling

Registered in [bootstrap/app.php](../bootstrap/app.php):

- `QueryException` / `PDOException` with `2002`, "Connection refused" or `SQLSTATE[HY000]` → [errors/db-connection.blade.php](../resources/views/errors/db-connection.blade.php) (503).
- `PostTooLargeException` → 413 with a Dutch message (JSON when the request expects JSON).
- Custom pages for 401/403/404/419/429/500/503 in [resources/views/errors/](../resources/views/errors/), plus
  [errors/azure-forbidden.blade.php](../resources/views/errors/azure-forbidden.blade.php) for disallowed SSO domains.

## Rate limits

| Limiter | Where |
|---|---|
| `throttle:10,1` | `POST /gisportaal/assistant`, `POST /ai/nl2where`, `GET /ai/nl2where-stream` |
| `throttle:6,1` | E-mail verification routes (stock `Auth::routes`) |
| none | `routes/api.php` (Profielplaatjes API) — `bootstrap/app.php` does not call `throttleApi()` and `RouteServiceProvider` is not registered in [bootstrap/providers.php](../bootstrap/providers.php) |
