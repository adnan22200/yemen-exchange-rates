Deployment guide — Google Cloud Run

1) Prerequisites
- Install Google Cloud SDK: https://cloud.google.com/sdk/docs/install
- Have a GCP project and billing enabled.

2) Prepare
- Edit `deploy.ps1` and set `GCP_PROJECT_ID` and `Region` and `AdminPath` values.

3) Run (PowerShell)
```powershell
./deploy.ps1
```

4) After successful deploy
- gcloud will print the service URL (e.g. https://asaar-app-xxxxx.run.app).
- Edit `public/robots.txt` and `public/sitemap.xml` to replace `YOUR_DOMAIN_OR_CLOUD_RUN_URL` with the actual URL.
- Open Google Search Console and submit `https://YOUR_DOMAIN/sitemap.xml` to help indexing.

Security notes
- Keep `ADMIN_PATH` secret and do not publish it in `robots.txt` or public pages.
- Consider enabling Identity-Aware Proxy or restricting access to the admin route.
