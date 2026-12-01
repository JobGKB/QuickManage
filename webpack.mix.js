const mix = require('laravel-mix');

mix.js('resources/js/app.js', 'public/js')
   .sass('resources/sass/style.scss', 'public/css')
   .sass('resources/sass/docs.scss', 'public/css')
    .sass('resources/sass/app_gallery.scss', 'public/css')
    .sass('resources/sass/GKB_Realisatie_Style.scss', 'public/css')
   .sass('resources/sass/custom_apps/testAI.scss', 'public/css')
   .sass('resources/sass/errors_style.scss', 'public/css')
   .sass('resources/sass/custom_apps/dataviewer.scss', 'public/css') 
   .sass('resources/sass/custom_apps/PBA_FMUTA6.scss', 'public/css') 
   .sass('resources/sass/custom_apps/ontvangstloket_iw.scss', 'public/css')
   .sass('resources/sass/custom_apps/gisportaal.scss', 'public/css')
   .sass('resources/sass/custom_apps/fme_running_custom_workspace.scss', 'public/css')
   .sass('resources/sass/custom_apps/quicksqan.scss', 'public/css')
   .browserSync({
       proxy: 'http://127.0.0.1:8000', // your Laravel backend
       open: true,
       notify: false,
   });