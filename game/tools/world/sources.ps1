$photos = Get-Content -LiteralPath "$PSScriptRoot/../../data/manifests/sources.json" -Raw | ConvertFrom-Json -AsHashtable
$folder = (New-Item -ItemType Directory -Path "$PSScriptRoot/../../src/world/map/photos" -Force).FullName
foreach ($name in $photos.Keys) {
    $image = $photos[$name][2]
    if ($photos[$name][1] -eq 'local') { continue }
    $suffix = [IO.Path]::GetExtension($image)
    $file = Join-Path $folder "$name$suffix"
    if (Test-Path -LiteralPath $file) { continue }
    if ($photos[$name][1] -eq 'film') {
        $frame = if ($name -eq 'towerRise') { '078' } else { '075' }
        Copy-Item -LiteralPath "$PSScriptRoot/../../data/surveys/lingyun-$frame.jpg" -Destination $file
        continue
    }
    $domains = if ($photos[$name][1] -eq 'guide') { 'news.smu.edu.cn' } else { 'portal.smu.edu.cn','www.smu.edu.cn' }
    foreach ($domain in $domains) {
        try {
            $request = Invoke-WebRequest -Uri "https://$domain/__local/$image" -TimeoutSec 40
            if ($request.Headers['Content-Type'] -notmatch 'image') { continue }
            [IO.File]::WriteAllBytes($file, $request.Content)
            Write-Output "$name $($request.Content.Length)"
            break
        } catch { Write-Warning $_ }
    }
    if (-not (Test-Path -LiteralPath $file)) { Write-Error "Unavailable image $image" }
}
