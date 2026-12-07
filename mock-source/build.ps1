$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$screens = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'screens.json') | ConvertFrom-Json
$routes = @('top','login','register','profile','properties','property','hearing','analyzing','result','documents','document-guide','create-document','preview','complete','consultation','mypage','unsupported','mypage-edit')
$logoSvg = [IO.File]::ReadAllBytes((Join-Path $root 'assets/logo-compass-03-icon.svg'))
$logoUri = 'data:image/svg+xml;base64,' + [Convert]::ToBase64String($logoSvg)
$brandLogoUri = 'data:image/svg+xml;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $root 'assets/logo-compass-03.svg')))
$brandMark = '<img class="brand-icon" src="' + $logoUri + '" width="40" height="40" alt="">'
$wordmark = '<span class="brand-wordmark">AkIya<span>Compass</span></span>'
$templates = for ($i = 0; $i -lt $screens.Count; $i++) {
    $html = [regex]::Match($screens[$i].html, '<x-dc>([\s\S]*?)</x-dc>').Groups[1].Value
    $html = [regex]::Replace($html, '<helmet>[\s\S]*?</helmet>', '')
    $html = $html.Replace('sc-camel-view-box=', 'viewBox=')
    $html = $html.Replace('チャットで文章をつくる（任意）', '文章の下書きを作る')
    $html = $html.Replace('width:402px', 'width:100%').Replace('width:332px', 'width:100%').Replace('width:260px', 'width:100%')
    $html = $html.Replace('height:874px', 'height:auto;min-height:100svh').Replace('overflow:hidden', 'overflow:visible').Replace('min-height:0', 'min-height:auto')
    $html = $html.Replace('0 35px', '0 var(--gutter)').Replace('14px 35px', '14px var(--gutter)').Replace('12px 35px', '12px var(--gutter)')
    $statusPattern = '<div style="width:100%;height:56px;[^"]*"><span>9:41</span><svg\b[\s\S]*?</svg></div>'
    $homePattern = '<div style="width:100%;height:20px;[^"]*"><div style="width:134px;height:5px;[^"]*"></div></div>'
    if ([regex]::Matches($html, $statusPattern).Count -ne 1 -or [regex]::Matches($html, $homePattern).Count -ne 1) {
        throw ('Expected one status bar and home indicator: ' + $routes[$i])
    }
    $html = [regex]::Replace($html, $statusPattern, '')
    $html = [regex]::Replace($html, $homePattern, '')
    $html = $html.Replace('<div style="flex:1;padding:', '<div class="screen-content" style="flex:1;padding:')
    $html = $html.Replace('<div style="width:100%;height:52px;', '<div class="property-header" style="width:100%;height:52px;')
    $html = $html.Replace('<div style="display:flex;border-top:', '<div class="property-navigation" style="display:flex;border-top:')
    $html = $html.Replace('<div style="background:#0C447C;flex:none">', '<div class="properties-header" style="background:#0C447C;flex:none">')
    if ($routes[$i] -eq 'mypage') {
        $html = [regex]::Replace($html, '<div\b[^>]*>本人情報の変更は「編集する」から行えます。</div>', '')
        $html = [regex]::Replace($html, '<div\b[^>]*>\s*<button\b[^>]*>編集する</button><button\b[^>]*>物件一覧に戻る</button></div>', '')
        $html = $html.Replace('</dl>', '</dl><button class="primary-button mypage-edit-action" type="button">本人情報を編集する</button>')
    }
    if ($routes[$i] -eq 'documents') {
        $groupPattern = '(<div style="margin:14px 0 8px;font-size:16px;font-weight:700">(?:サービスで作る書類|自分で取る書類)</div>)(.*?)(?=<div style="(?:margin:14px 0 8px;|margin-top:auto;))'
        $groups = [regex]::new($groupPattern, [Text.RegularExpressions.RegexOptions]::Singleline)
        if ($groups.Matches($html).Count -ne 2) { throw 'Expected two checklist groups' }
        $html = $groups.Replace($html, {
            param($group)
            $heading = $group.Groups[1].Value.Replace('<div ', '<div class="document-group-heading" ')
            $heading + '<div class="document-group">' + $group.Groups[2].Value + '</div>'
        })
    }
    if ($routes[$i] -in @('top', 'login')) {
        $iconPattern = '<svg\b[^>]*aria-label="AkIyaCompass"[^>]*>[\s\S]*?</svg>'
        if ([regex]::Matches($html, $iconPattern).Count -ne 1) { throw ('Expected brand icon: ' + $routes[$i]) }
        $iconSize = if ($routes[$i] -eq 'top') { 104 } else { 65 }
        $html = [regex]::Replace($html, $iconPattern, $brandMark.Replace('width="40" height="40"', ('width="' + $iconSize + '" height="' + $iconSize + '"')))
        $html = [regex]::Replace($html, '<span style="[^"]*">AkIya<span style="[^"]*">Compass</span></span>', $wordmark)
    }
    if ($routes[$i] -eq 'top') {
        $whiteGroup = [regex]::Match([Text.Encoding]::UTF8.GetString($logoSvg), '<g\b[\s\S]*?</g>').Value
        $whiteMark = '<svg class="brand-icon landing-mobile-mark" width="128" height="128" viewBox="0 0 240 240" aria-hidden="true">' + $whiteGroup + '</svg>'
        $svgWordmark = [regex]::Match([IO.File]::ReadAllText((Join-Path $root 'assets/logo-compass-03.svg')), '<text\b[\s\S]*?</text>').Value
        if (!$svgWordmark) { throw 'Provided SVG wordmark text missing' }
        $mobileWordmark = '<svg class="landing-mobile-wordmark" width="240" height="55" viewBox="280 0 1054 240" role="img" aria-label="AkIya Compass">' + $svgWordmark.Replace('fill="#0C447C"', 'fill="#FFFFFF"') + '</svg>'
        $html = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'top.html')
        $html = $html.Replace('{{brandMark}}', $brandMark).Replace('{{wordmark}}', $wordmark).Replace('{{whiteMark}}', $whiteMark).Replace('{{mobileWordmark}}', $mobileWordmark)
    }
    '<template id="screen-' + $routes[$i] + '" data-title="' + $screens[$i].title + '">' + $html + '</template>'
}
$templates += ($templates | Where-Object { $_.StartsWith('<template id="screen-create-document"') }).Replace('id="screen-create-document"', 'id="screen-property-info"').Replace('data-title="S09 書類作成"', 'data-title="物件情報シート"')
$templates += ($templates | Where-Object { $_.StartsWith('<template id="screen-preview"') }).Replace('id="screen-preview"', 'id="screen-property-preview"').Replace('data-title="S09 プレビュー確認"', 'data-title="物件情報シートのプレビュー"')
$templates += ($templates | Where-Object { $_.StartsWith('<template id="screen-hearing"') }).Replace('id="screen-hearing"', 'id="screen-hearing-confirm"').Replace('data-title="S05 ヒアリング"', 'data-title="ヒアリングの回答を確認"')
$css = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'style.css')
$js = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'app.js')
$guideImages = @{}
foreach ($name in @('guide-online-1.png', 'guide-purpose-choice.png', 'guide-purpose-certificate.png', 'guide-online-2.png')) {
    $imagePath = Join-Path $root ('assets/' + $name)
    if (Test-Path -LiteralPath $imagePath) { $guideImages[$name] = 'data:image/png;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes($imagePath)) }
}
$js = 'const guideImageSources = ' + ($guideImages | ConvertTo-Json -Compress) + ";`n" + $js
$output = @"
<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0C447C">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&amp;display=swap" rel="stylesheet">
<link rel="icon" type="image/svg+xml" href="$logoUri">
<title>Akiya Compass</title>
<style>$css</style>
</head>
<body>
<header class="site-header">
<a class="site-brand" href="#top" aria-label="Akiya Compass トップ"><img class="brand-lockup" src="$brandLogoUri" width="222" height="40" alt="Akiya Compass"></a>
<nav aria-label="メインナビゲーション" hidden><a href="#properties">物件一覧</a><a href="#consultation">相談先</a><a href="#mypage">マイページ</a></nav>
</header>
<div class="app-shell">
<aside class="site-sidebar" aria-label="サイドバー" hidden>
<a class="sidebar-brand" href="#top" aria-label="Akiya Compass トップ">$brandMark$wordmark</a>
<nav aria-label="メインナビゲーション"><a href="#properties">物件一覧</a><a href="#consultation">相談先</a><a href="#mypage">マイページ</a></nav>
<section class="sidebar-applicant" aria-label="本人情報"><p class="sidebar-applicant-label">本人情報</p><p class="sidebar-applicant-name"></p><p class="sidebar-applicant-address"></p><a href="#mypage">マイページで直す</a></section>
</aside>
<main id="app" tabindex="-1" aria-label="Akiya Compass"></main>
</div>
<noscript>このモックを表示するにはJavaScriptを有効にしてください。</noscript>
$($templates -join "`n")
<script>$js</script>
</body>
</html>
"@
[IO.File]::WriteAllText((Join-Path $root 'AkIya Compass.html'), $output, [Text.UTF8Encoding]::new($false))
Write-Output ('Built standalone HTML: ' + $templates.Count + ' base screens with 6 hearing steps')
