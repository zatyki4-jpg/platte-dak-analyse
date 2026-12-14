# Platte Dak Analyse / Flat Roofs

Flat roof photo risk assessment for homeowners in NL, PL and EN. Operator: Marka Construct BV.

## Release scope

- Google Play package: `be.markaconstruct.plattedakanalyse`.
- Product: `pda_monthly_10`, base plan `monthly`, automatic monthly renewal.
- Approved price: EUR 20 including tax in the euro market.
- Ten successful photo analyses per paid order period; no automatic overage, no rollover.
- Failed or rejected analysis releases the reserved slot. Idempotency keys protect retries.
- A paid renewal is identified by Google's `latestSuccessfulOrderId`, rather than the device clock or an extension of a grace period.
- Server verifies each customer purchase with Google before analysis and acknowledges eligible purchases.
- Customers restore purchases through Google Play without a separate app account. The company administrator signs in separately.

## Server

Use Node.js 24 or later. Run `npm ci`, `npm test`, then `npm start`.

| Variable | Requirement |
| --- | --- |
| `ANTHROPIC_API_KEY` | Required for analysis; secret |
| `ANTHROPIC_MODEL` | Optional model override; existing model remains the default |
| `PORT` | Optional, defaults to 3000 |
| `BILLING_REQUIRED` | Set to `true` only with the verified Play product, service account and persistent storage configured |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | Private service account JSON, server only; required when billing is enforced |
| `SUBSCRIPTION_DB_PATH` | Absolute SQLite path on a persistent mounted volume; required when billing is enforced |
| `PDA_OWNER_EMAIL` | Server-side identity for the sole company administrator |
| `PDA_OWNER_SETUP_HASH` | Lowercase SHA-256 hex digest of a random single-use activation code with at least 128 bits of entropy |
| `PDA_OWNER_SETUP_UNTIL` | ISO 8601 UTC expiry of the current activation code |

When `BILLING_REQUIRED` is true, the process refuses to start without its credentials and persistent database path. Do not mount the SQLite volume on multiple replicas. Run exactly one application replica. Do not enable Android purchases until the verifier and quota tests on the internal track pass. When billing is disabled, the existing web analysis remains available and the purchase button is hidden.

Endpoints:

- `GET /health`
- `GET /api/subscription/config`
- `GET /api/subscription/status`, Authorization bearer Google Play purchase token
- `POST /api/analyze`, image base64 and matching media type; when billing is enabled, bearer purchase token plus a unique `Idempotency-Key`
- Retired bank detail routes return HTTP 410.

Purchase tokens, photo bytes and raw model responses must never be logged. Photos are processed in memory. Temporary analysis result text is removed after 30 days by daily cleanup; usage metadata is removed after 400 days of inactivity for the paid period. Encrypted infrastructure backups, if enabled separately, need an aligned retention policy.

## Company sign-in

Owner login is available when the persistent billing store and owner identity are configured. Deliver the short-lived activation code privately. Only its digest goes in deployment settings. The owner chooses a separate password on first login. The server stores its salted scrypt hash. A new hash and expiry enable recovery. Consuming the new code invalidates previous sessions. Remove the configured email and redeploy to disable owner access.

The HTTPS form posts JSON to `/api/owner/login` and `/api/owner/logout` with `X-PDA-Owner: 1`. Owner analyses require this header, a valid 30-day server session and an idempotency key. Owner access covers analyses only. Each successful request uses company AI credit independently of the 10-photo customer and reviewer quotas. Never log codes, passwords, cookies or authorization headers.

## Android

Native Java application with a restricted WebView and Google Play Billing. Uses API 36, minimum API 26, JDK 17 and Gradle 8.11.1. Install Android SDK Platform 36 and Build Tools 35.0.0 or a compatible version supported by AGP 8.9.2. Set `ANDROID_HOME` or a local `android/local.properties` SDK path.

The release signing configuration reads `PDA_KEYSTORE_PATH`, `PDA_KEYSTORE_PASSWORD`, and `PDA_KEY_PASSWORD` from the process environment. Key alias: `pda-upload`. Keep the upload key and its passwords out of Git.

Run Gradle from `android`: `gradle bundleRelease lintRelease`. The AAB output is `android/app/build/outputs/bundle/release/app-release.aab`.

The app has camera capture through the system camera, system photo selection, CSV export through the Android document picker, purchase restoration and the Play subscription management link. It does not ask for gallery-wide access. TLS errors are never bypassed. Subscription purchase data is held in memory and restored from Google Play on launch.

## Store setup and verification

1. Upload the signed AAB to an internal-track draft to enable subscription product setup.
2. Create `pda_monthly_10` and the auto-renewing `monthly` base plan with a one-month period and EUR 20 tax-inclusive price in the intended euro markets. Confirm the price shown by Play.
3. Authorize a verifier service account for this application only. Its role must support reading purchases and acknowledging subscriptions. No release publishing permission is needed by this application server.
4. Provision the persistent single-replica SQLite volume and set the server billing environment variables.
5. Publish the privacy and terms pages, finish app access, Data Safety, content rating, target audience, ads and store listing declarations according to the final deployed implementation.
6. On the internal Play installation verify: purchase and acknowledgement, pending purchase, restore, cancelled/expired/on-hold access, ten-successful-analysis limit, failed-analysis refund, retry deduplication and paid renewal reset.
7. Complete the production release only after those checks succeed. A store draft or uploaded AAB is not a public release.

The model must not certify standards compliance from a photo or invent standard references or measurements. The app requires explicit photo transmission confirmation and renders model text as text rather than HTML.

### Railway billing and Play review

With a single replica, mount the private data volume at /data, set SUBSCRIPTION_DB_PATH to /data/usage/usage.sqlite and configure PLAY_VERIFIER_EMAIL. This mode replaces GOOGLE_PLAY_SERVICE_ACCOUNT_JSON. Bootstrap only once with PLAY_KEY_SETUP=true and BILLING_REQUIRED=false. Register the X.509 public certificate with the matching service account. Keep private files off public routes, logs and source control. Set PLAY_KEY_SETUP=false and PLAY_CHECK_PRODUCT=true to check the plan on startup. Confirm the volume fingerprint is unchanged and the expected monthly product is ACTIVE before enabling BILLING_REQUIRED. Track certificate expiration and rotate before expiry.

PLAY_REVIEW_HASH is the SHA-256 digest of a random 32–64 character base64url review credential held in the private Play Console App access form. It grants only the same analysis features, up to 10 successes per UTC calendar month. Disable by clearing the digest, or rotate by updating the digest and Play Console together. The raw credential is never stored in the application database, code or browser storage.
