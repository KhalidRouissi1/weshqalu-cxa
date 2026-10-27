# Deployment

Source: https://github.com/KhalidRouissi1/weshqalu-cxa (private).
Vercel project: `weshqalu-cxa` in `khalidrouissi1s-projects`.

Production uses PostgreSQL with `CXA_DATABASE_SCHEMA=weshqalu_cxa`. This is a separate schema from the original Tabuk data. The transaction-local schema setting supports pooled Neon connections. Demo mode seeds 30 synthetic observations and linked tasks; these are not association results.

Provider keys, the supplied session secret, and the generated production admin password are stored in ignored private `.env` and `.env.production.local` files and encrypted Vercel environment variables. Read the production admin password from that private file; the public README demo password does not apply to production. Never commit these files or copy their values into issues or build logs.

The public origin must match the deployed production domain. Preview deployments have their own hostnames; review origin configuration before enabling preview-specific integrations. Secure cookies are enabled on hosted environments.

Local servers run through `portless` using the name in `portless.json`. Production deployments use Vercel, not Portless.
