<?php

namespace App\Http\Controllers;

use App\Models\CustomApp;
use Illuminate\Support\Str;
 
use App\Models\AppCategorie;
use App\Services\AgolAppTokenService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Session;

class CustomAppsController extends Controller
{
    public function create() 
    {    

        return view('pages.custom_apps.create', [
             

        ]);
    }

    public function store(Request $request) 
    {   
        // Validate input
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'url' => 'required|url',
            'description' => 'nullable|string',
            'category' => 'nullable|integer',
            'app_thumbnail' => 'nullable|image|mimes:jpeg,png,gif,webp|max:2048',
        ]);
        
        // Generate unique hash_id

        do {
            $uniqid = Str::uuid();
        } while (CustomApp::where('uniqid', $uniqid)->exists());
          
        $app = new CustomApp();
        $app->name = $request['name'];
        $app->description = $request['description'] ?? '';
        $app->custom_app_url = $request['url'];
        $app->folder_id = session('folder_id');
        $app->cat_id = $request['category'] ?? null;
        $app->uniqid = $uniqid;
         
        if ($request->hasFile('app_thumbnail')) {
            $file = $request->file('app_thumbnail');
            $filename = $uniqid . '.' . $file->extension();
            $file->storeAs('custom_app_thumbnails', $filename, 'public');
            $app->custom_app_thumbnail = $filename;
        }
        
        $app->save();

        // Return JSON response for AJAX
        if ($request->expectsJson()) {
            return response()->json([
                'message' => 'App aangemaakt!',
                'app' => $app
            ], 201);
        }
        
        // Redirect for form submit
        return back()->with('success','App aangemaakt!');
    }


    public function edit($uniqid) 
    {
        $custom_app = CustomApp::with('custom_app_category')
        ->where('uniqid', $uniqid)
        ->first();

        $categories = AppCategorie::get();

        // dd($custom_app);

        //redirect
        return view('pages.custom_apps.edit', [
            'custom_app' => $custom_app,       
            'categories' => $categories,
        ]);
    }

    public function update(Request $req, $uniqid) 
    {
        $req->validate([
            'app_thumbnail' => 'nullable|image|mimes:jpeg,png,gif,webp|max:2048',
        ]);

        // dd($req->input());
        $custom_app = CustomApp::where('uniqid', $uniqid)->firstOrFail();
        $custom_app->name = $req->input('name');
        $custom_app->custom_app_url = $req->input('url');
       
        $custom_app->description = $req->input('description');
        $custom_app->cat_id = $req->input('category');
 
        if ($req->hasFile('app_thumbnail')) {
            $file = $req->file('app_thumbnail');
            $filename = $uniqid . '.' . $file->extension();
            $file->storeAs('custom_app_thumbnails', $filename, 'public');
            $custom_app->custom_app_thumbnail = $filename;
        }

        $custom_app->save();
        //redirect
        return back()->with('success','App bijgewerkt!');
    }

    public function updateCategoryCustomApps(Request $request, $uniqid)
    {
        $request->validate([
            'custom_app_ids' => ' ',
            'custom_app_ids.*' => ' ',
        ]);

        $category = AppCategorie::where('uniqid', $uniqid)->firstOrFail();
        $selectedIds = $request->input('custom_app_ids', []);

        // Remove cat_id from apps that were in this category but are now deselected
        CustomApp::where('cat_id', $category->id)
            ->whereNotIn('id', $selectedIds)
            ->update(['cat_id' => null]);

        // Assign cat_id to newly selected apps
        if (!empty($selectedIds)) {
            CustomApp::whereIn('id', $selectedIds)
                ->update(['cat_id' => $category->id]);
        }

        return response()->json(['success' => true]);
    }


      public function destroy($uniqid)
    {
        // $id = Hash::make('1');
         
        $app = CustomApp::where('uniqid',$uniqid)->delete();
       
        // $apps = App::get();
        // $var = 'TEST'; 
        // dd($apps);
        return back()->with('success','App verwijderd!');
    }

    public function ShowLegplan_kunstgras()
    {
       

        return view('custom_apps.legplan_kunstgras.index', [
             
        ]);
    }

    public function Legplan_kunstgrasFile(string $path)
    {
        // Explicit types: content sniffing would serve js/css as text/plain, which browsers refuse for modules and stylesheets.
        $types = [
            'css' => 'text/css; charset=utf-8',
            'js' => 'text/javascript; charset=utf-8',
            'md' => 'text/markdown; charset=utf-8',
            'svg' => 'image/svg+xml',
            'png' => 'image/png',
            'woff2' => 'font/woff2',
        ];

        $root = realpath(resource_path('claude_apps/Legplan_kunstgras_app'));
        $file = realpath($root . DIRECTORY_SEPARATOR . $path);
        $relative = $file !== false && $root !== false ? str_replace('\\', '/', substr($file, strlen($root) + 1)) : '';
        $extension = strtolower(pathinfo($relative, PATHINFO_EXTENSION));

        abort_if(
            $root === false || $file === false || !is_file($file)
                || !str_starts_with($file, $root . DIRECTORY_SEPARATOR)
                || !preg_match('#^(css|js|libs|assets|docs)/#', $relative)
                || !isset($types[$extension]),
            404
        );

        return response()->file($file, ['Content-Type' => $types[$extension]]);
    }

    public function ShowDCMR_kaart()
    {
        return view('custom_apps.DCMR_kaart.index', [
        ]);
    }

    public function ShowGKB_Bodemkwaliteitskaart(Request $request)
    {
        return view('custom_apps.GKB_Bodemkwaliteitskaart.index', [
            'credential' => AgolAppTokenService::bodemExperience()->credential($request->getSchemeAndHttpHost()),
        ]);
    }

    /**
     * Fresh ArcGIS credential for the open Bodemkwaliteitskaart page, so the token can be renewed before it expires.
     */
    public function GKB_BodemkwaliteitskaartToken(Request $request)
    {
        $credential = AgolAppTokenService::bodemExperience()->credential($request->getSchemeAndHttpHost());

        return $credential
            ? response()->json($credential)->header('Cache-Control', 'no-store')
            : response()->json(['message' => 'Aanmelden bij ArcGIS Online is mislukt.'], 503);
    }


}
