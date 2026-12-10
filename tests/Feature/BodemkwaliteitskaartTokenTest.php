<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BodemkwaliteitskaartTokenTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config(['services.agol_bodem_experience' => [
            'portal'        => 'https://GKB.maps.arcgis.com/',
            'username'      => 'app_user',
            'password'      => 'app_pass',
            'token_minutes' => 480,
        ]]);
        $this->withoutMiddleware();
    }

    public function test_page_embeds_app_account_credential_and_reuses_cached_token(): void
    {
        $expires = now()->addHours(8)->getTimestampMs();
        Http::fake(['gkb.maps.arcgis.com/*' => Http::response(['token' => 'agol-token', 'expires' => $expires, 'ssl' => true])]);

        $this->get('/GKB-Bodemkwaliteitskaart')
            ->assertOk()
            ->assertSee('"token":"agol-token"', false)
            ->assertSee('"server":"https:\/\/gkb.maps.arcgis.com"', false)
            ->assertDontSee('app_pass');

        $this->getJson('/GKB-Bodemkwaliteitskaart/api/token')
            ->assertOk()
            ->assertJson(['token' => 'agol-token', 'expires' => $expires, 'userId' => 'app_user']);

        Http::assertSentCount(1);
        Http::assertSent(fn (Request $request) => $request->url() === 'https://gkb.maps.arcgis.com/sharing/rest/generateToken'
            && $request['username'] === 'app_user'
            && $request['password'] === 'app_pass'
            && $request['client'] === 'referer'
            && $request['referer'] === 'http://localhost');
    }

    public function test_almost_expired_cached_token_is_renewed(): void
    {
        Http::fake(['gkb.maps.arcgis.com/*' => Http::sequence()
            ->push(['token' => 'old-token', 'expires' => now()->addMinutes(40)->getTimestampMs()])
            ->push(['token' => 'new-token', 'expires' => now()->addHours(8)->getTimestampMs()])]);

        $this->getJson('/GKB-Bodemkwaliteitskaart/api/token')->assertJson(['token' => 'old-token']);
        $this->travel(15)->minutes();
        $this->getJson('/GKB-Bodemkwaliteitskaart/api/token')->assertJson(['token' => 'new-token']);
    }

    public function test_failed_sign_in_falls_back_to_normal_arcgis_login(): void
    {
        Http::fake(['gkb.maps.arcgis.com/*' => Http::response(['error' => ['code' => 400, 'message' => 'Invalid username or password.']])]);

        $this->get('/GKB-Bodemkwaliteitskaart')
            ->assertOk()
            ->assertSee('var credential = null;', false);

        $this->getJson('/GKB-Bodemkwaliteitskaart/api/token')->assertStatus(503);
    }
}
