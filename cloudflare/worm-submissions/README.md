# WORM submission service

## Deploy
Open Cloudflare Dashboard → Workers & Pages → worm-submissions → Edit code.
Replace the Hello World ES-module source with the entire contents of worker.js and Deploy.
Required bindings: WORM_BUCKET (R2 bucket worm-community-submissions), TURNSTILE_SECRET (secret).
Keep R2 private. Do not enable Cloudflare Access on the public Worker. Do not commit secrets.
The public site key is in tentang/worm-submissions.js; it is not a secret.
GET /health returns service worm-submissions, version 1, ok true when bindings exist.
The About form stays disabled until that response and the Turnstile script are available.
Only https://resolusimekanika.github.io is permitted by this version. If using a custom domain, update Worker origin/hostname and Turnstile hostname together.

## Test
Open https://resolusimekanika.github.io/tentang/ in a normal browser.
In the Resolusi Mekanika tab, scroll below the text. Choose a small original image, enter a test name/location, check permission, submit. Check for a success ID.
In the R2 dashboard, open worm-community-submissions → incoming → matching ID. Download the original file, submission.txt and submission.json. Compare the original file size or checksum with the uploaded one. Delete the test prefix manually.
Test from mobile with a small photo and short video, and confirm both language modes.
The health response only checks bindings; it does not prove successful upload.

## Limits and privacy
Version 1: five files, 40,000,000 bytes total, one multipart request. No conversion or compression.
Common image/video extensions and basic signatures are validated; this is not a malware scanner. Review unknown files cautiously. No public read/list/delete route. Originals and submission metadata are private R2 objects. The JSON is written last as completion marker; incomplete prefixes can occur after connection/runtime failures. Never publish submissions automatically.
Turnstile is validated server-side before reading files; hostname and action are checked. Size checks and Turnstile mitigate abuse but do not guarantee cost control. Monitor R2 usage; add Cloudflare rate limiting before higher-volume use. Larger/resumable video uploads need a separate multipart protocol.
