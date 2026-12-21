# teag.me web

Vinext runs the App Router on Vite. TanStack Redact renders the browser UI, and React renders the server components. Better Auth uses PostgreSQL for accounts, sessions, and passkeys. Both the web app and the Expo scanner use `/api/auth`.

## Local development

Use Node 22.22+ or Node 24 and install dependencies from the repository root with `pnpm install`. Create `apps/web/.env.local` with `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_BASE_URL` to your local origin, such as `http://localhost:3000`. Use a migrated PostgreSQL database. Configure your social sign-in and PostHog environment variables when testing those integrations.

```sh
pnpm dev
pnpm --filter @teag/web typecheck
pnpm --filter @teag/web exec vinext check
```

## Production build

Run `pnpm build` and `pnpm start` from the repository root to build and serve the Node version. The build runs the existing Drizzle migrations against `DATABASE_URL_UNPOOLED` or `DATABASE_URL` when configured. Point those variables at the intended database before building.

The Vercel project uses `apps/web` as its root directory. Its build command, `pnpm run build --mode vercel`, uses Nitro to generate Vercel Build Output API artifacts. The deployment needs the existing database, auth, storage, billing, and analytics environment variables. Keep `BETTER_AUTH_URL` aligned with the HTTPS origin registered for OAuth callbacks and passkeys.

App Store sandbox transactions can unlock Pro only for the dedicated review account identified by the optional server-only `APP_STORE_SANDBOX_USER_ID`. Set it to the teag.me user ID of the account provided to App Review. Leave it unset to disable sandbox entitlements. Sandbox events cannot replace a production App Store subscription.

[Vinext migration guide](https://vinext.dev/docs/getting-started/migrating) · [TanStack Redact integration](https://tanstack.com/redact/latest/docs/vinext) · [Better Auth integration](https://better-auth.com/docs/integrations/next)

## Tracked QR expiration

Expiration is off by default. Turn on **Set expiration** when creating or editing a tracked QR code to choose a local date and time. The app stores the UTC instant and stops serving the link at that instant. Turn the switch off and save to remove a deadline. Static QR images generated without a tracking link cannot be revoked.

The scheduled Cloudflare Worker in `worker/` uses Hyperdrive for PostgreSQL and a native R2 binding. It processes up to 40 expired codes every 15 minutes, including archived ones. It deletes both object keys before committing the database deletion. A storage failure leaves the code inaccessible and eligible for a later retry. Scan rows cascade on deletion. Only the account's monthly usage total and a SHA-256 digest reserving the retired path remain.

Run these checks from `apps/web`. The integration test starts a temporary local PostgreSQL cluster and requires PostgreSQL tools on PATH.

```sh
bash scripts/test-qr-expiration.sh
pnpm typecheck
```

Apply migration `0006_qr_expiration` through the normal web build before activating the Worker. Confirm that `worker/wrangler.jsonc` points to the same R2 bucket used by the web app. The DB binding uses a dedicated Railway PostgreSQL login through Cloudflare Hyperdrive with TLS enabled and query caching disabled. Deploy the Worker separately.

```sh
pnpm cleanup:deploy
```

## Owner notifications

Apply migration `0013_owner_notifications` with the web build. The workspace bell is for admins. Account counts start at migration for existing admins and are marked read individually. Existing unapproved Android testers appear until an admin marks them added or grants Pro. Add them in Google Play first. Marking them added updates the shared queue only.

For optional immediate signup emails set all three server variables in the web deployment. Use `RESEND_API_KEY` for a Resend sending key, `OWNER_ALERT_FROM` for a verified sender and `OWNER_ALERT_EMAIL` for a private owner mailbox. The mailbox receives signup addresses, including unverified submissions. Delivery is best effort with no retries. Leave these unset in previews to avoid sending test data.
