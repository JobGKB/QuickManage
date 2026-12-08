@extends('layouts.app')

@section('content')
    @include('includes.menu')

    <div class="container-fluid">
         <div class="row">
                <div class="offset-lg-2 col-lg-9">
                    <div class="breadcrumbs">
                         <nav aria-label="breadcrumb">
                            <ol class="breadcrumb">
                                <li class="breadcrumb-item active" aria-current="page">Analytics</li>
                            </ol>
                        </nav>
                    </div>
                </div>
         </div>
        <div class="row">
            <div class="offset-lg-2 col-lg-9">
                <div class="header-container">
                    <h2 class="m-0">Analytics  </h2>
                        <span class="info-tooltip" tabindex="0"
                            aria-label="Meer informatie over templates">
                                <i class="fa-solid fa-circle-info" style="font-size: 22px;"></i>
                                <span class="info-tooltip-text" role="tooltip">
                                    Hier vindt je de analytics/data van de GKB App Gallery. 
                                </span>
                        </span>
                </div>
                 
            </div>
        </div>
        <div class="row">
            <div class="offset-lg-2 col-lg-9 col-md-12">
                <div class="body-container">
                    <div class="analytics-container">
                        <div class="row">

                            <div class="col-lg-3">
                                <div class="an-sub-container">

                                    <p>Live Users</p>

                                    <div class="live_icon_wrapper">
                                        <div class="live_icon"> </div>  
                                        <div class="live_number" id="live-visitor-count"> 0 </div>
                                        <i class="fa-solid fa-user  "> </i>
                                    </div>

                                </div>

                            </div>

                            <div class="col-lg-3">                               
                                <div class="an-sub-container">
                                    <p>Apps</p>

                                    <div class="an-sub-container-data">
                                        <div>{{ $all_Apps }}</div>
                                    </div>


                                </div>
                            </div>

                             <div class="col-lg-3">
                                <div class="an-sub-container">
                                    <p>Categorieën</p>

                                    <div class="an-sub-container-data">
                                        <div>{{ $totaal_Categories }}</div>
                                    </div>
                                </div>
                            </div>

                            <div class="col-lg-3">                               
                                <div class="an-sub-container">
                                    <p>Unieke gebruikers deze maand</p>

                                    <div class="an-sub-container-data">
                                        <div>{{ $unique_Users_This_Month }}</div>
                                    </div>
                                </div>
                            </div>

                        </div>
                        <div class="row">
                            <div class="col-lg-6">
                                <div class="an-live-app-container">
                                    <h5>Live apps</h5>

                                    <div class="an-sub-live-app-container" id="live-apps">
                                        <p class="an-live-app-empty">Momenteel geen apps in gebruik...</p> 
                                    </div>

                                </div>
                            </div>
                            <div class="col-lg-6">
                                <div class="an-live-app-container">
                                    <h5>Views per app <span id="weekly-app-views-title">deze week</span></h5>

                                    <div class="an-week-nav">
                                        <button type="button" class="an-week-btn" id="weekly-app-views-prev" aria-label="Vorige week">
                                            <i class="fa-solid fa-chevron-left"></i>
                                        </button>
                                        <p class="an-live-app-visitors" id="weekly-app-views-range" aria-live="polite">{{ $weeklyAppViews['start'] }} t/m {{ $weeklyAppViews['end'] }}</p>
                                        <button type="button" class="an-week-btn" id="weekly-app-views-next" aria-label="Volgende week" disabled>
                                            <i class="fa-solid fa-chevron-right"></i>
                                        </button>
                                        <span class="an-week-total">Totaal: <span class="an-live-app-count" id="weekly-app-views-total">{{ $weeklyAppViews['total'] }}</span> views</span>
                                    </div>

                                    <div class="an-sub-live-app-container an-chart-container">
                                        <p class="an-live-app-empty" id="weekly-app-views-empty" @if (count($weeklyAppViews['views'])) hidden @endif>Geen views in deze week...</p>
                                        <div class="an-chart-wrapper">
                                            <canvas id="weekly-app-views-chart" aria-label="Views per app" role="img"></canvas>
                                        </div>
                                    </div>

                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <div class="row">
            <div class="offset-lg-2 col-lg-9"> 
                @if ($message = Session::get('success'))
                    <div class="successMessage alert alert-success alert-block pt-3">  
                        <strong>{{ $message }}</strong>
                    </div>
                @endif
                @if ($errors->any())
                    @foreach ($errors->all() as $error)
                        <div class="alert alert-danger alert-block pt-3">
                            <strong>{{ $error }}</strong>
                        </div>
                    @endforeach 
                @endif
            </div>
        </div>
    </div> 


     <script>
    (function () {
        var countEl = document.getElementById('live-visitor-count');
        var appsEl = document.getElementById('live-apps');

        function getJson(url) {
            return fetch(url, { credentials: 'same-origin', cache: 'no-store', headers: { 'Accept': 'application/json' } })
                .then(function (response) {
                    return response.ok ? response.json() : null;
                });
        }

        function refreshLiveVisitors() {
            getJson('/manage/analytics/live-visitors')
                .then(function (data) {
                    if (countEl && data && typeof data.count !== 'undefined') {
                        countEl.textContent = data.count;
                    }
                })
                .catch(function () { /* ignore transient errors */ });
        }

        // Built with textContent so visitor names and URLs can't inject HTML.
        function renderLiveApps(apps) {
            appsEl.replaceChildren();

            if (!apps.length) {
                var empty = document.createElement('p');
                empty.className = 'an-live-app-empty';
                empty.textContent = 'Momenteel geen apps in gebruik...';
                appsEl.appendChild(empty);
                return;
            }

            apps.forEach(function (app) {
                var item = document.createElement('div');
                item.className = 'an-live-app-item';
                item.title = app.page_url;

                var header = document.createElement('div');
                header.className = 'an-live-app-header';

                var name = document.createElement('span');
                name.className = 'an-live-app-name';
                name.textContent = app.label;

                var count = document.createElement('span');
                count.className = 'an-live-app-count';
                count.textContent = app.visitors.length;

                var visitors = document.createElement('div');
                visitors.className = 'an-live-app-visitors';
                visitors.textContent = app.visitors.join(', ');

                header.appendChild(name);
                header.appendChild(count);
                item.appendChild(header);
                item.appendChild(visitors);
                appsEl.appendChild(item);
            });
        }

        function refreshLiveApps() {
            if (!appsEl) {
                return;
            }

            getJson('/manage/analytics/live-apps')
                .then(function (data) {
                    if (data && Array.isArray(data.apps)) {
                        renderLiveApps(data.apps);
                    }
                })
                .catch(function () { /* ignore transient errors */ });
        }

        function refresh() {
            refreshLiveVisitors();
            refreshLiveApps();
        }

        refresh();
        setInterval(refresh, 3000);
    })();
    </script>

    {{--
        Pinned version with SRI. layouts/app loads the ArcGIS SDK, which brings an AMD loader (a global "define").
        Chart.js would register itself there instead of creating window.Chart, so "define" is hidden while it loads.
    --}}
    <script>window.__analyticsAmdDefine = window.define; window.define = undefined;</script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js@4.6.3/dist/chart.umd.min.js" integrity="sha384-15+MaZPOQzB6LgzespevqKOM2SRE6r5627BhWsFOtm0OQQS0adbw35Gsmt3mxPVE" crossorigin="anonymous"></script>
    <script>window.define = window.__analyticsAmdDefine; delete window.__analyticsAmdDefine;</script>

    <script>
    (function () {
        var canvas = document.getElementById('weekly-app-views-chart');
        var titleEl = document.getElementById('weekly-app-views-title');
        var rangeEl = document.getElementById('weekly-app-views-range');
        var totalEl = document.getElementById('weekly-app-views-total');
        var emptyEl = document.getElementById('weekly-app-views-empty');
        var prevBtn = document.getElementById('weekly-app-views-prev');
        var nextBtn = document.getElementById('weekly-app-views-next');

        if (!canvas || !window.Chart) {
            return;
        }

        var displayedWeek = 0;
        var requestedWeek = 0;
        var latestRequest = 0;

        var chart = new Chart(canvas, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{
                    label: 'Views',
                    data: [],
                    backgroundColor: '#439034',
                    borderRadius: 4,
                    maxBarThickness: 60
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: { ticks: { autoSkip: false } },
                    y: { beginAtZero: true, ticks: { precision: 0 } }
                }
            }
        });

        function weekTitle(week) {
            if (week === 0) {
                return 'deze week';
            }

            return week === -1 ? 'vorige week' : (-week) + ' weken geleden';
        }

        function render(data) {
            displayedWeek = requestedWeek = data.week;
            titleEl.textContent = weekTitle(data.week);
            rangeEl.textContent = data.start + ' t/m ' + data.end;
            totalEl.textContent = data.total;
            emptyEl.hidden = data.views.length > 0;
            nextBtn.disabled = data.week >= 0;

            chart.data.labels = data.labels;
            chart.data.datasets[0].data = data.views;
            chart.update();
        }

        function loadWeek(week) {
            var request = ++latestRequest;
            requestedWeek = week;
            nextBtn.disabled = week >= 0;

            fetch('/manage/analytics/weekly-app-views?week=' + week, { credentials: 'same-origin', headers: { 'Accept': 'application/json' } })
                .then(function (response) {
                    if (!response.ok) {
                        throw new Error('HTTP ' + response.status);
                    }

                    return response.json();
                })
                .then(function (data) {
                    // Ignore responses of weeks the user has already clicked past.
                    if (request === latestRequest) {
                        render(data);
                    }
                })
                .catch(function () {
                    if (request === latestRequest) {
                        requestedWeek = displayedWeek;
                        nextBtn.disabled = displayedWeek >= 0;
                    }
                });
        }

        prevBtn.addEventListener('click', function () {
            loadWeek(requestedWeek - 1);
        });

        nextBtn.addEventListener('click', function () {
            if (requestedWeek < 0) {
                loadWeek(requestedWeek + 1);
            }
        });

        render(@json($weeklyAppViews));
    })();
    </script>
@endsection
