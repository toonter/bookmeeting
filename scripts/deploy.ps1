# Auto-Deploy Script for Google Apps Script
$rootDir = Split-Path -Parent $PSScriptRoot
Set-Location $rootDir

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " Starting Deploy to Google Apps Script... " -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 1. Push code from src/ to Apps Script
Write-Host "[1/2] Pushing code from src/ to Apps Script..." -ForegroundColor Yellow
cmd.exe /c "clasp push -f"

if ($LASTEXITCODE -eq 0) {
    # 2. Deploy to Deployment ID
    Write-Host "[2/2] Deploying to Deployment ID..." -ForegroundColor Yellow
    cmd.exe /c "clasp deploy -i AKfycbztXzszgCkka8z6Nlt-m7JpMNTZz0go2duFdeQrZilsBNTPPZDSxvSme9QbB0Jl-SVcog -d AutoDeploy"
    
    Write-Host ""
    Write-Host "==========================================" -ForegroundColor Green
    Write-Host " Deploy Completed Successfully! " -ForegroundColor Green
    Write-Host " Web App URL: https://script.google.com/macros/s/AKfycbztXzszgCkka8z6Nlt-m7JpMNTZz0go2duFdeQrZilsBNTPPZDSxvSme9QbB0Jl-SVcog/exec" -ForegroundColor Green
    Write-Host "==========================================" -ForegroundColor Green
} else {
    Write-Host "Push failed. Please check errors above." -ForegroundColor Red
}
