<?php

use App\Http\Controllers\CustomAppsController;
use App\Http\Controllers\FmeAppRunningCustomWorkspace;
use App\Http\Controllers\QuicksqanController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Auth\LogoutAGOLController;
/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
|
| Here is where you can register web routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| contains the "web" middleware group. Now create something great!
|
*/
// Simple health-check endpoint for FME HTTPCaller: GET /ping -> "pong"
Route::get('/ping', fn() => response('pong', 200)
    ->header('Content-Type', 'text/plain'));


Route::get('/', function () {
    return view('auth.login');
});

Auth::routes(['verify' => true, 'register' => false]);
 
// All routes below require authentication
Route::middleware(['auth'])->group(function () {                                                                                                    
    Route::get('/dashboard', [App\Http\Controllers\DashboardController::class, 'index']);                                                           
    Route::get('/dashboard/live-visitors', [App\Http\Controllers\DashboardController::class, 'liveVisitors']);                                      

    // Route::get('/apps', [App\Http\Controllers\AppsController::class, 'index']);                                                              
    // Manage (fme) App routes                                                                                                                  
    Route::get('/manage/apps/create', [App\Http\Controllers\AppsController::class, 'create']);                                                  
    Route::post('/manage/apps/store', [App\Http\Controllers\AppsController::class, 'store']);                                                   
    Route::get('/manage/apps/edit/{unique}', [App\Http\Controllers\AppsController::class, 'edit']);                                             
    Route::patch('/manage/apps/update/{unique}', [App\Http\Controllers\AppsController::class, 'update']);                                       
    Route::delete('/manage/apps/delete/{unique}', [App\Http\Controllers\AppsController::class, 'destroy']);                                     

    // FME service lookup for the app edit form (token stays server-side)
    Route::get('/manage/apps/{unique}/fme/services', [App\Http\Controllers\FmeProxyController::class, 'services']);

    // FME browser for the app create form (shared FME_SERVER_TOKEN stays server-side)
    Route::get('/manage/fme/repositories', [App\Http\Controllers\FmeProxyController::class, 'repositories']);
    Route::get('/manage/fme/repositories/{repository}/items', [App\Http\Controllers\FmeProxyController::class, 'repositoryItems']);
    Route::get('/manage/fme/workspaces/{repository}/{workspace}/services', [App\Http\Controllers\FmeProxyController::class, 'workspaceServices']);
    Route::get('/manage/fme/workspaces/{repository}/{workspace}/parameters', [App\Http\Controllers\FmeProxyController::class, 'workspaceParameters']);
                                     

    // Manage Custom App routes                                                                                                 
    // Route::get('/manage/custom-apps/create', [App\Http\Controllers\CustomAppsController::class, 'create']);                  
    Route::post('/manage/custom-apps/store', [App\Http\Controllers\CustomAppsController::class, 'store']);                      
    Route::get('/manage/custom-apps/edit/{unique}', [App\Http\Controllers\CustomAppsController::class, 'edit']);                
    Route::patch('/manage/custom-apps/update/{unique}', [App\Http\Controllers\CustomAppsController::class, 'update']);          
    Route::delete('/manage/custom-apps/delete/{unique}', [App\Http\Controllers\CustomAppsController::class, 'destroy']);        

    // Manage App Gallery routes
    Route::get('/manage/app-gallery', [App\Http\Controllers\AppGalleryController::class, 'index']);                                     
    Route::get('/manage/app-gallery/category/create', [App\Http\Controllers\AppGalleryController::class, 'createCat']);                 
    Route::post('/manage/app-gallery/category/store', [App\Http\Controllers\AppGalleryController::class, 'storeCat']);                  
    Route::get('/manage/app-gallery/category/{unique}', [App\Http\Controllers\AppGalleryController::class, 'showCat']);                 
    Route::get('/manage/app-gallery/category/edit/{unique}', [App\Http\Controllers\AppGalleryController::class, 'editCat']);                   
    Route::patch('/manage/app-gallery/category/update/{unique}', [App\Http\Controllers\AppGalleryController::class, 'updateCat']);      
    Route::post('/manage/app-gallery/category/update-apps/{unique}', [App\Http\Controllers\AppsController::class, 'updateCategoryApps']);
    Route::post('/manage/app-gallery/category/update-custom-apps/{unique}', [App\Http\Controllers\CustomAppsController::class, 'updateCategoryCustomApps']);
    Route::delete('/manage/app-gallery/category/delete/{unique}', [App\Http\Controllers\AppGalleryController::class, 'destroyCat']);

    // Manage Folder routes
    Route::get('/manage/folders', [App\Http\Controllers\FoldersController::class, 'index']);
    Route::get('/manage/folder/create', [App\Http\Controllers\FoldersController::class, 'create']);
    Route::post('/manage/folders/store', [App\Http\Controllers\FoldersController::class, 'store']);
    Route::get('/manage/folders/{unique}/view', [App\Http\Controllers\FoldersController::class, 'show']);
    Route::delete('/manage/folders/delete/{unique}', [App\Http\Controllers\FoldersController::class, 'delete']);

    // Manage Profile routes
    Route::get('/manage/profile/{unique}/edit', [App\Http\Controllers\ProfileController::class, 'edit']);
    Route::patch('/manage/profile/{unique}', [App\Http\Controllers\ProfileController::class, 'update']);

    // Manage Template routes
    Route::get('/manage/templates', [App\Http\Controllers\TemplatesController::class, 'index']);
    Route::get('/manage/template/create', [App\Http\Controllers\TemplatesController::class, 'create']);
    Route::get('/manage/template/edit/{unique}', [App\Http\Controllers\TemplatesController::class, 'edit']);
    Route::patch('/manage/template/update/{unique}', [App\Http\Controllers\TemplatesController::class, 'update']);
    Route::post('/manage/template/store', [App\Http\Controllers\TemplatesController::class, 'store']);

    // Manage Account, Settings, QuickDataViewer routes
    Route::get('/manage/analytics', [App\Http\Controllers\AnalyticsController::class, 'index']);
    Route::get('/manage/analytics/live-visitors', [App\Http\Controllers\AnalyticsController::class, 'liveVisitors']);
    Route::get('/manage/analytics/live-apps', [App\Http\Controllers\AnalyticsController::class, 'liveApps']);
    Route::get('/manage/analytics/weekly-app-views', [App\Http\Controllers\AnalyticsController::class, 'weeklyAppViewsJson']);
    Route::get('/manage/accounts', [App\Http\Controllers\AccountController::class, 'index']);
    Route::get('/manage/settings', [App\Http\Controllers\SettingsController::class, 'index']);
    Route::patch('/manage/settings/update', [App\Http\Controllers\SettingsController::class, 'update']);

    // Documentation: the /docs front page and its CMS. Inside the auth group on purpose:
    // only QuickManage accounts get in, Microsoft SSO sessions and guests do not.
    Route::get('/docs', [App\Http\Controllers\DOCSController::class, 'index']);
    Route::get('/manage/documentation', [App\Http\Controllers\DOCSController::class, 'manage']);
    Route::get('/manage/documentation/subject/create', [App\Http\Controllers\DOCSController::class, 'createSubject']);
    Route::post('/manage/documentation/subject/store', [App\Http\Controllers\DOCSController::class, 'storeSubject']);
    Route::get('/manage/documentation/subject/edit/{unique}', [App\Http\Controllers\DOCSController::class, 'editSubject'])->whereUuid('unique');
    Route::patch('/manage/documentation/subject/update/{unique}', [App\Http\Controllers\DOCSController::class, 'updateSubject'])->whereUuid('unique');
    Route::delete('/manage/documentation/subject/delete/{unique}', [App\Http\Controllers\DOCSController::class, 'destroySubject'])->whereUuid('unique');
    // {unique} of create/store is the subject the content is added to.
    Route::get('/manage/documentation/content/create/{unique}', [App\Http\Controllers\DOCSController::class, 'createContent'])->whereUuid('unique');
    Route::post('/manage/documentation/content/store/{unique}', [App\Http\Controllers\DOCSController::class, 'storeContent'])->whereUuid('unique');
    Route::get('/manage/documentation/content/edit/{unique}', [App\Http\Controllers\DOCSController::class, 'editContent'])->whereUuid('unique');
    Route::patch('/manage/documentation/content/update/{unique}', [App\Http\Controllers\DOCSController::class, 'updateContent'])->whereUuid('unique');
    Route::delete('/manage/documentation/content/delete/{unique}', [App\Http\Controllers\DOCSController::class, 'destroyContent'])->whereUuid('unique');

});

// Claude artifact apps (config/artifact_apps.php), e.g. /eisenhower and /leeghwater.
// Open to QuickManage users (normal login) and to Microsoft SSO users (azure.required allows both).
// Data is stored in local JSON files, not in MySQL: see docs/modules/artifact-apps.md
Route::middleware(['azure.required'])->group(function () {
    foreach (array_keys(config('artifact_apps.apps', [])) as $artifactApp) {
        Route::prefix($artifactApp)->controller(App\Http\Controllers\ArtifactAppController::class)->group(function () use ($artifactApp) {
            Route::get('/', 'show')->name($artifactApp)->defaults('app', $artifactApp);
            Route::get('/api/snapshot', 'snapshot')->defaults('app', $artifactApp);
            Route::get('/api/query', 'query')->defaults('app', $artifactApp);
            Route::post('/api/write', 'write')->defaults('app', $artifactApp);
            Route::post('/api/profiles', 'profiles')->defaults('app', $artifactApp);
            Route::post('/api/assets', 'uploadAsset')->defaults('app', $artifactApp);
            Route::get('/_blob/{asset}', 'asset')->where('asset', '[a-f0-9]{32}')->defaults('app', $artifactApp);
        });
    }
});

// Public routes

Route::middleware(['track.visit', 'azure.required'])->group(function () {
    Route::get('/visit-heartbeat', fn() => response()->noContent());

    Route::get('/app-gallery/overzicht', [App\Http\Controllers\AppGalleryController::class, 'GKB_AppGallery_Container']);

    Route::get('/app-gallery/{cat_uniqid}', [App\Http\Controllers\AppGalleryController::class, 'GKB_AppGallery_CatContainer']);
    
    // Named: TrackPageVisit logs an analytic_reports row for every successful view of this route.
    Route::get('/apps/view/{unique}', [App\Http\Controllers\AppsController::class, 'show'])->name('apps.view');

    // Server-side FME proxy (keeps the per-app workspace token off the client)
    Route::get('/apps/{unique}/fme/parameters', [App\Http\Controllers\FmeProxyController::class, 'parameters']);
    Route::post('/apps/{unique}/fme/upload', [App\Http\Controllers\FmeProxyController::class, 'upload']);
    Route::post('/apps/{unique}/fme/run', [App\Http\Controllers\FmeProxyController::class, 'run']);

    Route::get('/manage/quickdataviewer', [App\Http\Controllers\QuickDataViewerController::class, 'index']); 
    Route::post('/api/quickdataviewer/convert-gdb', [App\Http\Controllers\QuickDataViewerController::class, 'convertGdb']);
    Route::post('/api/quickdataviewer/convert-dwg', [App\Http\Controllers\QuickDataViewerController::class, 'convertDwg']);

    Route::get('/PBA-FMUTA6-VerwerkWeekIndexatie', [App\Http\Controllers\PBA_IWController::class, 'index']);
    Route::get('/Ontvangstloket-IW', [App\Http\Controllers\Ontvangstloket_IWController::class, 'index']);
    Route::get('/exporteerquicksqan', [App\Http\Controllers\QuicksqanController::class, 'index'])->name('quicksqan.export');
    Route::redirect('/ExporteerQuicksqan', '/exporteerquicksqan', 301);

    Route::get('/FmeRunDynamicURL', [App\Http\Controllers\FmeAppRunningCustomWorkspace::class, 'index']);
    Route::get('/LegplanKunstgras', [App\Http\Controllers\CustomAppsController::class, 'ShowLegplan_kunstgras']);
    Route::get('/GKB-Bodemkwaliteitskaart', [App\Http\Controllers\CustomAppsController::class, 'ShowGKB_Bodemkwaliteitskaart']);
    
});
Route::get('/DCMR-Kaart', [App\Http\Controllers\CustomAppsController::class, 'ShowDCMR_kaart']);
// Server-side FME proxies for the PBA, Ontvangstloket and FmeRunDynamicURL pages (FME tokens stay off the client).
// Same access as the pages above, but without track.visit so API calls don't count as page visits.
Route::middleware(['azure.required'])->group(function () {
    Route::get('/PBA-FMUTA6-VerwerkWeekIndexatie/api/indexaties', [App\Http\Controllers\PBA_IWController::class, 'indexaties']);
    Route::post('/PBA-FMUTA6-VerwerkWeekIndexatie/api/indexaties', [App\Http\Controllers\PBA_IWController::class, 'saveIndexaties']);
    Route::get('/PBA-FMUTA6-VerwerkWeekIndexatie/api/download', [App\Http\Controllers\PBA_IWController::class, 'download']);

    Route::post('/Ontvangstloket-IW/api/upload', [App\Http\Controllers\Ontvangstloket_IWController::class, 'upload']);
    Route::post('/Ontvangstloket-IW/api/run', [App\Http\Controllers\Ontvangstloket_IWController::class, 'run']);
    Route::post('/Ontvangstloket-IW/api/submit', [App\Http\Controllers\Ontvangstloket_IWController::class, 'submit']);

    Route::get('/FmeRunDynamicURL/api/services', [App\Http\Controllers\FmeAppRunningCustomWorkspace::class, 'services']);
    Route::post('/FmeRunDynamicURL/api/run', [App\Http\Controllers\FmeAppRunningCustomWorkspace::class, 'run']);

    // Renews the ArcGIS token of the app account for the open Bodemkwaliteitskaart page.
    Route::get('/GKB-Bodemkwaliteitskaart/api/token', [App\Http\Controllers\CustomAppsController::class, 'GKB_BodemkwaliteitskaartToken']);
});

// Static files (css/js/libs/assets/docs) of the Legplan kunstgras app, served from resources/claude_apps/Legplan_kunstgras_app.
Route::middleware(['azure.required'])->group(function () {
    Route::get('/LegplanKunstgras/{path}', [App\Http\Controllers\CustomAppsController::class, 'Legplan_kunstgrasFile'])
        ->where('path', '(css|js|libs|assets|docs)/.+')
        ->name('legplan_kunstgras.file');
});

 
// Azure (Microsoft Entra ID) SSO routes
Route::get('/auth/azure/redirect', [App\Http\Controllers\Auth\AzureAuthController::class, 'redirect'])->name('azure.login');
Route::get('/auth/azure/callback', [App\Http\Controllers\Auth\AzureAuthController::class, 'callback'])->name('azure.callback');
Route::post('/auth/azure/logout', [App\Http\Controllers\Auth\AzureAuthController::class, 'logout'])->name('azure.logout');

// ArcGIS OAuth routes
Route::get('/arcgis/loginAGOL', function () {
    $portal = rtrim(config('services.arcgis.portal'), '/');

    return redirect(
        $portal . '/sharing/oauth2/authorize?' . http_build_query([
            'client_id'     => config('services.arcgis.client_id'),
            'response_type' => 'code',
            'redirect_uri'  => config('services.arcgis.redirect_uri'),
        ])
    );
})->name('arcgis.loginAGOL');
// AI routes (require auth + rate limiting)
Route::middleware(['auth', 'arcgis.required'])->group(function () {

    Route::get('/testAI', [App\Http\Controllers\AIController::class, 'index'])->name('testAI');
    Route::post('/logoutAGOL', [LogoutAGOLController::class, 'logout'])->name('logoutAGOL');

    Route::get('/gisportaal', [App\Http\Controllers\GISPortaalController::class, 'index'])->name('gisportaal');
    Route::get('/gisportaal/groups/{groupId}/maps', [App\Http\Controllers\GISPortaalController::class, 'groupMaps'])->name('gisportaal.groupMaps');

    Route::post('/gisportaal/assistant', [App\Http\Controllers\GISAssistentController::class, 'chat'])
        ->middleware('throttle:10,1')
        ->name('gisportaal.assistant');

});

// Route::get('/oauth-callback', [App\Http\Controllers\AIController::class, 'callback']);
Route::get('/oauth-callback', [App\Http\Controllers\GISPortaalController::class, 'callback']);
 
Route::middleware(['auth', 'throttle:10,1'])->group(function () {
    Route::post('/ai/nl2where', [App\Http\Controllers\AIController::class, 'nl2where'])->name('ai.nl2where');
    Route::get('/ai/nl2where-stream', [App\Http\Controllers\AIController::class, 'nl2whereStream']);
});