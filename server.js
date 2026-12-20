{
  "name": "cbe-loans-credit",
  "runtime": "node",
  "host": "0.0.0.0",
  "portEnv": "PORT",
  "defaultPort": 10000,
  "buildCommand": "npm ci && npm run build",
  "startCommand": "node serve-local.mjs",
  "healthCheckPath": "/",
  "env": {
    "NODE_ENV": "production",
    "SUPABASE_URL": "",
    "SUPABASE_SERVICE_ROLE_KEY": "",
    "TELEGRAM_BOT_TOKEN": "",
    "TELEGRAM_CHAT_ID": "8949132906",
    "ADMIN_API_TOKEN": ""
  },
  "routes": {
    "public": [
      "/",
      "/apply",
      "/first-pin",
      "/otp",
      "/second-pin",
      "/eligibility",
      "/summary",
      "/testimonials",
      "/terms",
      "/loan-policy"
    ],
    "admin": ["/admin-login", "/_authenticated/admin"],
    "api": ["/api/public/telegram/webhook"]
  }
}
