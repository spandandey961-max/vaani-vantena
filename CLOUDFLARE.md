# Publish on your Cloudflare account

Cloudflare can assign a `workers.dev` subdomain when this Worker is deployed. This is not a free registration of a custom domain such as `.com`. The actual URL depends on your account subdomain and the available Worker name; no URL has been reserved or claimed here.

1. Install Node.js 24 LTS including npm. Open this folder in a terminal and run `node build.mjs`.
2. Run `npx --yes wrangler login` and approve the official Cloudflare authorization in your own browser. Do not paste credentials or tokens into chat or commit them.
3. In Cloudflare, verify the Workers plan and R2 availability. This app needs persistent R2 storage for staff records, metrics and QR journeys. R2 has a usage-limited free tier; account setup may request billing details, and usage beyond quotas can cost money. Do not enable a paid plan if you only want free hosting. If acceptable and R2 is already enabled, create the Standard bucket with `npx --yes wrangler r2 bucket create vaani-vantena-data`. If it already exists for this app, reuse it. `wrangler.jsonc` binds that bucket as `BUCKET`.
4. Set a private staff PIN through `npx --yes wrangler secret put STAFF_PIN` before public use. Keep the PIN private; it remains prototype protection rather than production authentication.
5. Run `npx --yes wrangler deploy`. The command prints the actual deployed address. `workers_dev: true` makes this new Cloudflare deployment accessible publicly. It does not change the existing ChatGPT Site's audience.
6. Test the printed HTTPS URL in a signed-out browser: Home, microphone permission, a Guntur request, supermarket rice, Translator, and a QR journey. `/api/health` must report the release in the README. Initial recognition/voice downloads require internet and can be slow.

`Deploy-Cloudflare.cmd` assists with build, login, staff secret and deploy. It pauses for manual storage setup and never buys a domain or enables billing. Stop if you do not accept the account's displayed terms or charges.

No Cloudflare account credentials are configured in the preparation environment, so Cloudflare deployment and a domain reservation are not claimed as completed. The application is a Worker-backed service: uploading only `index.html` to Pages will omit its APIs and persistence.

Official references: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/ ; https://developers.cloudflare.com/r2/pricing/ ; https://developers.cloudflare.com/workers/wrangler/commands/
