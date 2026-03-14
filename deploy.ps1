<#
PowerShell deployment helper for Google Cloud Run.

USAGE:
  1. Install Google Cloud SDK and run `gcloud auth login`.
  2. Open this folder and edit the variables below.
  3. Run this script in PowerShell: `./deploy.ps1` (may require execution policy change).
#>

$Project = 'GCP_PROJECT_ID'       # replace with your project id
$Region  = 'us-central1'          # replace with your desired region
$Image   = "gcr.io/$Project/asaar-app"
$Service = 'asaar-app'
$AdminPath = '/admin-9f3b2e'      # choose a secret admin path

if ($Project -eq 'GCP_PROJECT_ID') {
  Write-Host "Please edit deploy.ps1 and set `GCP_PROJECT_ID` before running." -ForegroundColor Yellow
  exit 1
}

Write-Host "Setting gcloud project to $Project and building image..." -ForegroundColor Cyan
gcloud config set project $Project

Write-Host "Enabling required APIs..." -ForegroundColor Cyan
gcloud services enable run.googleapis.com containerregistry.googleapis.com cloudbuild.googleapis.com

Write-Host "Submitting build to Cloud Build (this will upload source and build image)..." -ForegroundColor Cyan
gcloud builds submit --tag $Image .

Write-Host "Deploying to Cloud Run in region $Region..." -ForegroundColor Cyan
gcloud run deploy $Service `
  --image $Image `
  --platform managed `
  --region $Region `
  --allow-unauthenticated `
  --set-env-vars PORT=8080,ADMIN_PATH=$AdminPath

Write-Host "Deployment finished. If successful, gcloud will print the service URL." -ForegroundColor Green
