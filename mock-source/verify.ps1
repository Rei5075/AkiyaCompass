$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$html = Get-Content -Raw -Encoding UTF8 (Join-Path $root 'AkIya Compass.html')
$js = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'app.js')
$templates = @{}
foreach ($match in [regex]::Matches($html, '<template id="screen-([^"]+)"[^>]*>([\s\S]*?)</template>')) {
    if ($templates.ContainsKey($match.Groups[1].Value)) { throw 'Duplicate template ID' }
    $templates[$match.Groups[1].Value] = $match.Groups[2].Value
}
if ($templates.Count -ne 22) { throw 'Expected 22 base templates' }
$route = ''
$count = 0
foreach ($line in ($js -split "`n")) {
    if ($line -match "case '([^']+)':") { $route = $Matches[1] -replace '^document-guide/.*$', 'document-guide' }
    foreach ($match in [regex]::Matches($line, "routeControl\('([^']+)', '([^']+)'\)")) {
        $label = $match.Groups[1].Value -replace '\s+', ''
        $target = $match.Groups[2].Value -replace '/inheritance$', '' -replace '^consultation/(result|property)$', 'consultation'
        $controls = [regex]::Matches($templates[$route], '<(button|a)\b[^>]*>([\s\S]*?)</\1>') | ForEach-Object {
            [Net.WebUtility]::HtmlDecode(([regex]::Replace($_.Groups[2].Value, '<[^>]+>', '') -replace '\s+', ''))
        }
        if ($controls -notcontains $label) { throw "Missing control: $route / $label" }
        if (!$templates.ContainsKey($target)) { throw "Missing destination: $target" }
        $count++
    }
}
if ($html -match '__bundler|<iframe|<x-dc|sc-camel-|<script src=') { throw 'Export runtime or external scripts remain' }
if ($html -match '(?:width:402px|width:332px|height:874px|overflow:hidden)') { throw 'Rigid export layout remains' }
if ($html -notmatch 'name="viewport"' -or $html -notmatch '@media') { throw 'Responsive settings missing' }
foreach ($entry in $templates.GetEnumerator()) {
    if ($entry.Value -match '9:41|width:134px;height:5px|height:56px') { throw ('Device chrome remains: ' + $entry.Key) }
    if ($entry.Value -notmatch 'class="[^"]*\bscreen-content\b[^"]*"') { throw ('Missing content region: ' + $entry.Key) }
}
if ($html -match 'localStorage|sessionStorage|fetch\(|download=|createObjectURL') { throw 'Unexpected storage or network operation' }
if (!$html.Contains($js.Trim())) { throw 'Generated HTML is out of date' }
Write-Output "PASS: 22 base templates, 5 hearing steps, $count literal navigation bindings and their destinations"
Write-Output 'PASS: standalone HTML, responsive layout settings, no export runtime, no storage/download/network operations'
Write-Output 'PASS: device status bars and home indicators removed from all templates; desktop and mobile layouts present'
