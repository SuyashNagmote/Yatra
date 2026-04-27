param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectId,

    [string]$Region = "asia-south1",

    [string]$ServiceName = "yatra-mvp",

    [switch]$Private
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot

if (-not $env:CLOUDSDK_CONFIG) {
    $env:CLOUDSDK_CONFIG = Join-Path $repoRoot ".gcloud"
}

Push-Location $repoRoot

try {
    Write-Host "Using Cloud SDK config at $env:CLOUDSDK_CONFIG" -ForegroundColor DarkCyan
    Write-Host "Enabling required Google Cloud APIs for project $ProjectId..." -ForegroundColor Cyan
    & gcloud.cmd services enable `
        run.googleapis.com `
        cloudbuild.googleapis.com `
        artifactregistry.googleapis.com `
        --project $ProjectId

    $deployArgs = @(
        "run",
        "deploy",
        $ServiceName,
        "--source",
        ".",
        "--project",
        $ProjectId,
        "--region",
        $Region,
        "--platform",
        "managed",
        "--port",
        "8080",
        "--memory",
        "512Mi",
        "--cpu",
        "1",
        "--max-instances",
        "1",
        "--min-instances",
        "0"
    )

    if ($Private) {
        $deployArgs += "--no-allow-unauthenticated"
    } else {
        $deployArgs += "--allow-unauthenticated"
    }

    Write-Host "Deploying $ServiceName to Cloud Run in $Region..." -ForegroundColor Cyan
    & gcloud.cmd @deployArgs

    Write-Host "Deployment completed." -ForegroundColor Green
} finally {
    Pop-Location
}
