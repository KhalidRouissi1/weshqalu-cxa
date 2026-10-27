# External integration and future scope

1. Obtain the hackathon PDF and actual Replit API/auth contract; compare them with `docs/REPLIT_INTEGRATION.md`.
2. Add association-reviewed knowledge as live approved sources, with authoritative URLs.
3. Configure and test signed identity, webhook events, and membership lookup against a sandbox.
4. Exercise PostgreSQL persistence and restart behavior using an isolated CXA database.
5. Configure a real AI key and evaluate classification/recommendation quality on a separately labelled representative dataset; current passing tests evaluate deterministic fallback and mocked failures.
6. Before a shared production deployment, configure secure cookies, a public origin, unique secrets, distributed request limits, retention policy, backups, and identity revocation.
7. Extend the retained voice adapter only after the text journey has been accepted. Billing, cross-organization comparisons, and scheduled report delivery remain outside this prototype.
