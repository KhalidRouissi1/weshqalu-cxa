# Local setup

From the containing workspace folder:

```sh
npm run setup
npm run dev
```

Open http://localhost:3011. Admin: http://localhost:3011/admin, demo password `cxa-demo-2026`.

Or run `npm ci`, `npm run setup`, then `npm run dev` inside this application folder. Setup creates an ignored `.env.local` with a random session secret and preserves an existing configuration. Use fictional information and documents for the shared demo.

See [README](README.md) for optional providers and production configuration.

For a local demo that stays running after the starting terminal closes, run `npm run build` and then `npm run start:local`. This starts a detached local process; its PID and logs are in ignored `.data/server.pid` and `.data/server.log`. Running `start:local` again reuses a healthy existing app.
