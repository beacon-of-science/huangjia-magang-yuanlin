$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$game = Join-Path $root 'Shunde-Explorer.html'
$archive = Join-Path $root 'Shunde-Campus-Life.zip'
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $game).Hash
$verify = Join-Path $root 'test-output/package-check'
$documents = 'PLAY.txt','Deep-update.md','Update-notes.md','Indoor-evidence.md','Commerce-evidence.md' | ForEach-Object { Join-Path $root $_ }
Compress-Archive -LiteralPath (@($game) + $documents) -DestinationPath $archive -Force
Expand-Archive -LiteralPath $archive -DestinationPath $verify -Force
if ((Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $verify 'Shunde-Explorer.html')).Hash -ne $hash) {
    throw 'Game checksum mismatch after extraction'
}
Get-FileHash -Algorithm SHA256 -LiteralPath $archive,$game | Format-List
