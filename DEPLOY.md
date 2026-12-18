# Deployment
Local: bash setup_and_check.sh then uvicorn (serves API + built UI :8000),
or frontend npm run dev (:5173, proxy to :8000).
Docker: docker build -t skillgap-ai . && docker run -p 8000:8000 -e JWT_SECRET=... skillgap-ai
Compose: docker compose up app (add --profile full for Postgres+Redis).
Render: render.yaml blueprint, Docker runtime, /health check; set JWT_SECRET
(auto), LLM key, Google/Slack creds, DATABASE_URL (managed Postgres) in dashboard.
Production notes: set strong JWT_SECRET, CORS_ORIGINS to your domain, managed
Postgres, REDIS_URL for Celery jobs, SMTP_* for email. SQLite is demo-grade
and resets on ephemeral redeploy.
