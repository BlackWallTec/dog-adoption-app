# reporte-pruebas.ps1
# Corre todas las pruebas (vp test para api/web + Gradle para android) y genera un PDF.
# Uso:  powershell -ExecutionPolicy Bypass -File reporte-pruebas.ps1 -Repo "C:\ruta\dog-adoption-app"
param(
  [string]$Repo = (Get-Location).Path,
  [string]$Salida = (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Reporte_pruebas.pdf'),
  [switch]$SinAndroid
)
$ErrorActionPreference = 'Continue'
$tmp = Join-Path $env:TEMP ('reporte-pruebas-' + (Get-Date -Format 'yyyyMMddHHmmss'))
New-Item -ItemType Directory -Force $tmp | Out-Null
$json = Join-Path $tmp 'vitest.json'

# 1) vp test (api + web)
Write-Host '== vp test (api, web)' -ForegroundColor Cyan
Push-Location $Repo
& vp test run --reporter=default --reporter=json "--outputFile.json=$json"
Pop-Location

# 2) Android (Gradle)
$xmls = @()
if (-not $SinAndroid) {
  Write-Host '== Android :app:testDebugUnitTest' -ForegroundColor Cyan
  if (-not $env:JAVA_HOME) {
    $jbr = 'C:\Program Files\Android\Android Studio\jbr'
    if (Test-Path $jbr) { $env:JAVA_HOME = $jbr }
  }
  Push-Location (Join-Path $Repo 'apps\android')
  & .\gradlew.bat :app:testDebugUnitTest --continue --console=plain
  Pop-Location
  $xmls = Get-ChildItem (Join-Path $Repo 'apps\android\app\build\test-results\testDebugUnitTest\*.xml') -ErrorAction SilentlyContinue
}

# 3) Juntar resultados por modulo
function Esc([string]$s) { [System.Net.WebUtility]::HtmlEncode($s) }
$mods = [ordered]@{}
function Get-Mod($n) {
  if (-not $mods.Contains($n)) { $mods[$n] = @{ files = New-Object System.Collections.ArrayList; fails = New-Object System.Collections.ArrayList; skips = New-Object System.Collections.ArrayList } }
  $mods[$n]
}

if (Test-Path $json) {
  $j = Get-Content $json -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($tr in $j.testResults) {
    $rel = $tr.name.Replace('\', '/').Replace($Repo.Replace('\', '/') + '/', '')
    $parts = $rel.Split('/')
    $m = Get-Mod ($(if ($parts[0] -eq 'apps') { $parts[1] } else { $parts[0] }))
    $p = 0; $f = 0; $s = 0
    foreach ($a in $tr.assertionResults) {
      switch ($a.status) {
        'passed' { $p++ }
        'failed' { $f++; [void]$m.fails.Add(@($rel, $a.fullName, ($a.failureMessages -join "`n"))) }
        default  { $s++; [void]$m.skips.Add(@($rel, $a.fullName, $a.status)) }
      }
    }
    if ($tr.status -eq 'failed' -and $tr.assertionResults.Count -eq 0) { $f++; [void]$m.fails.Add(@($rel, '(error al cargar el archivo)', $tr.message)) }
    [void]$m.files.Add(@($rel, $p, $f, $s))
  }
} else { Write-Warning 'No se genero el JSON de vp test.' }

foreach ($x in $xmls) {
  $m = Get-Mod 'android'
  [xml]$doc = Get-Content $x.FullName -Raw -Encoding UTF8
  $suite = $doc.testsuite
  $p = 0; $f = 0; $s = 0
  foreach ($tc in $suite.testcase) {
    $err = $tc.SelectSingleNode('failure'); if (-not $err) { $err = $tc.SelectSingleNode('error') }
    if ($err) { $f++; [void]$m.fails.Add(@($suite.name, $tc.name, ($err.message + "`n" + $err.InnerText))) }
    elseif ($tc.SelectSingleNode('skipped')) { $s++; [void]$m.skips.Add(@($suite.name, $tc.name, 'skipped')) }
    else { $p++ }
  }
  [void]$m.files.Add(@($suite.name, $p, $f, $s))
}

# 4) HTML
$resumen = ''; $secciones = ''; $G = @(0, 0, 0, 0)
foreach ($n in $mods.Keys) {
  $d = $mods[$n]
  $tp = 0; $tf = 0; $ts = 0
  foreach ($r in $d.files) { $tp += $r[1]; $tf += $r[2]; $ts += $r[3] }
  $G[0] += $d.files.Count; $G[1] += $tp; $G[2] += $tf; $G[3] += $ts
  $cls = $(if ($tf) { 'bad' } else { '' })
  $resumen += "<tr><td>$(Esc $n)</td><td>$($d.files.Count)</td><td class=ok>$tp</td><td class=$cls>$tf</td><td>$ts</td></tr>"
  $filas = ($d.files | Sort-Object { $_[0] } | ForEach-Object { "<tr><td class=mono>$(Esc $_[0])</td><td>$($_[1])</td><td class=$(if ($_[2]) {'bad'})>$($_[2])</td><td>$($_[3])</td></tr>" }) -join ''
  $fallas = ($d.fails | ForEach-Object { "<div class=fail><b>$(Esc $_[0])</b><br>$(Esc $_[1])<pre>$(Esc $_[2])</pre></div>" }) -join ''
  if (-not $fallas) { $fallas = '<p class=ok>Sin fallas.</p>' }
  $omit = ($d.skips | ForEach-Object { "<li><span class=mono>$(Esc $_[0])</span>: $(Esc $_[1]) ($($_[2]))</li>" }) -join ''
  if ($omit) { $omit = "<p><b>Omitidas / pendientes:</b></p><ul>$omit</ul>" }
  $secciones += "<h2>$(Esc $n)</h2><p>$($d.files.Count) archivos &middot; <b>$tp</b> pasadas &middot; <b>$tf</b> fallidas &middot; <b>$ts</b> omitidas</p><h3>Detalle de fallas</h3>$fallas$omit<h3>Resultados por archivo / clase</h3><table><tr><th>Archivo / clase</th><th>Pasadas</th><th>Fallidas</th><th>Omitidas</th></tr>$filas</table>"
}
$resumen += "<tr class=total><td>Total</td><td>$($G[0])</td><td>$($G[1])</td><td>$($G[2])</td><td>$($G[3])</td></tr>"
$fecha = Get-Date -Format 'dd/MM/yyyy HH:mm'
$html = @"
<!doctype html><html lang=es><head><meta charset=utf-8><title>Reporte de pruebas</title><style>
body{font-family:Segoe UI,Arial,sans-serif;font-size:10.5pt;color:#222}
h1{font-size:20pt;margin:0 0 4px} h2{font-size:14pt;border-bottom:2px solid #2b6cb0;padding-bottom:3px;margin-top:22px} h3{font-size:11pt;margin:12px 0 4px}
table{border-collapse:collapse;width:100%;margin:6px 0} th,td{border:1px solid #ccc;padding:3px 6px;text-align:left} th{background:#edf2f7}
td:not(:first-child),th:not(:first-child){text-align:right;width:70px} .total td{font-weight:bold;background:#f7fafc}
.ok{color:#276749} .bad{color:#c53030;font-weight:bold} .mono{font-family:Consolas,monospace;font-size:8.5pt} .sub{color:#555}
.fail{border-left:4px solid #c53030;padding:4px 8px;margin:6px 0;background:#fff5f5} pre{white-space:pre-wrap;font-size:8pt} tr{page-break-inside:avoid}
</style></head><body>
<h1>Reporte de pruebas</h1>
<p class=sub>Generado el $fecha &middot; vp test run (api, web) y gradlew :app:testDebugUnitTest (android)</p>
<h2>Resumen por m&oacute;dulo</h2>
<table><tr><th>M&oacute;dulo</th><th>Archivos</th><th>Pasadas</th><th>Fallidas</th><th>Omitidas</th></tr>$resumen</table>
$secciones
</body></html>
"@
$htmlPath = Join-Path $tmp 'reporte.html'
$html | Out-File -FilePath $htmlPath -Encoding utf8

# 5) HTML -> PDF con Edge (viene con Windows)
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { Write-Error "No encontre Edge. Abre $htmlPath e imprimelo a PDF."; exit 1 }
$uri = ([Uri]$htmlPath).AbsoluteUri
& $edge --headless=new --disable-gpu --no-pdf-header-footer "--print-to-pdf=$Salida" $uri 2>$null | Out-Null
Start-Sleep -Seconds 2
Write-Host ("== Total: {0} pasadas, {1} fallidas, {2} omitidas" -f $G[1], $G[2], $G[3]) -ForegroundColor Green
Write-Host "PDF: $Salida"
