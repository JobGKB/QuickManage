<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Signs in to ArcGIS Online with a fixed app account (generateToken) and returns the token as an
 * ArcGIS "credential" that an Experience Builder app can use, so users don't have to sign in themselves.
 *
 * Tokens are bound to the referer (the site origin) and cached, so AGOL is only asked for a new one
 * shortly before the cached token expires.
 */
class AgolAppTokenService
{
    // A cached token is handed out only while it is valid for at least this long.
    private const MIN_REMAINING_SECONDS = 1800;

    public function __construct(private readonly array $config)
    {
    }

    public static function bodemExperience(): self
    {
        return new self((array) config('services.agol_bodem_experience'));
    }

    /**
     * @return array{server: string, token: string, expires: int, ssl: bool, userId: string}|null
     */
    public function credential(string $referer): ?array
    {
        if (empty($this->config['username']) || empty($this->config['password'])) {
            Log::warning('AGOL app account is not configured (AGOL_BODEM_EXPERIENCE_USER/PASS).');

            return null;
        }

        $key = 'agol_app_token:' . sha1($this->portal() . '|' . $this->config['username'] . '|' . $referer);

        $cached = Cache::get($key);
        if (is_array($cached) && $cached['expires'] - now()->getTimestampMs() > self::MIN_REMAINING_SECONDS * 1000) {
            return $cached;
        }

        $credential = $this->generateToken($referer);
        if ($credential) {
            $ttl = intdiv($credential['expires'] - now()->getTimestampMs(), 1000) - self::MIN_REMAINING_SECONDS;
            if ($ttl > 0) {
                Cache::put($key, $credential, $ttl);
            }
        }

        return $credential;
    }

    private function generateToken(string $referer): ?array
    {
        try {
            $response = Http::asForm()->timeout(20)->post($this->portal() . '/sharing/rest/generateToken', [
                'username'   => $this->config['username'],
                'password'   => $this->config['password'],
                'client'     => 'referer',
                'referer'    => $referer,
                'expiration' => max(60, (int) ($this->config['token_minutes'] ?? 480)),
                'f'          => 'json',
            ]);
        } catch (Throwable $e) {
            Log::warning('AGOL generateToken request failed: ' . $e->getMessage());

            return null;
        }

        // AGOL reports errors (e.g. wrong password) as HTTP 200 with an "error" object.
        $token = $response->successful() ? $response->json('token') : null;
        if (! is_string($token) || $token === '') {
            Log::warning('AGOL generateToken returned no token.', [
                'status' => $response->status(),
                'error'  => $response->json('error.message') ?? $response->json('error.details'),
            ]);

            return null;
        }

        return [
            'server'  => $this->portal(),
            'token'   => $token,
            'expires' => (int) $response->json('expires'),
            'ssl'     => (bool) $response->json('ssl', true),
            'userId'  => (string) $this->config['username'],
        ];
    }

    private function portal(): string
    {
        return rtrim(strtolower((string) ($this->config['portal'] ?? '')), '/');
    }
}
