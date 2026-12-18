$ErrorActionPreference = 'Stop'
& node (Join-Path $PSScriptRoot 'release-offline.mjs')
if ($LASTEXITCODE -ne 0) { throw "Offline release failed (exit $LASTEXITCODE)" }
