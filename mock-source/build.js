#!/usr/bin/env node
// Node equivalent of mock-source/build.ps1 / build.py.
// Place this file in mock-source/ and run: node mock-source/build.js
// Writes the same standalone HTML ('AkIya Compass.html') in the repo root.
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const ROOT = path.dirname(HERE);

function b64Uri(mime, p) {
  return `data:${mime};base64,` + fs.readFileSync(p).toString('base64');
}
function readText(p) {
  let s = fs.readFileSync(p, 'utf8');
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  return s;
}
function count(re, s) {
  const m = s.match(re);
  return m ? m.length : 0;
}

const screens = JSON.parse(readText(path.join(HERE, 'screens.json')));
const routes = [
  'top', 'login', 'register', 'profile', 'properties', 'property',
  'hearing', 'analyzing', 'result', 'documents', 'document-guide',
  'create-document', 'preview', 'complete', 'consultation', 'mypage',
  'unsupported', 'mypage-edit',
];
const logoUri = b64Uri('image/svg+xml', path.join(ROOT, 'assets/logo-compass-03-icon.svg'));
const brandLogoUri = b64Uri('image/svg+xml', path.join(ROOT, 'assets/logo-compass-03.svg'));
const brandMark = `<img class="brand-icon" src="${logoUri}" width="40" height="40" alt="">`;
const wordmark = '<span class="brand-wordmark">AkIya<span>Compass</span></span>';

const templates = [];
screens.forEach((screen, i) => {
  const m = screen.html.match(/<x-dc>([\s\S]*?)<\/x-dc>/);
  let html = m ? m[1] : '';
  html = html.replace(/<helmet>[\s\S]*?<\/helmet>/g, '');
  html = html.split('sc-camel-view-box=').join('viewBox=');
  html = html.split('width:402px').join('width:100%')
             .split('width:332px').join('width:100%')
             .split('width:260px').join('width:100%');
  html = html.split('height:874px').join('height:auto;min-height:100svh')
             .split('overflow:hidden').join('overflow:visible')
             .split('min-height:0').join('min-height:auto');
  html = html.split('0 35px').join('0 var(--gutter)')
             .split('14px 35px').join('14px var(--gutter)')
             .split('12px 35px').join('12px var(--gutter)');
  const statusPattern = /<div style="width:100%;height:56px;[^"]*"><span>9:41<\/span><svg\b[\s\S]*?<\/svg><\/div>/g;
  const homePattern = /<div style="width:100%;height:20px;[^"]*"><div style="width:134px;height:5px;[^"]*"><\/div><\/div>/g;
  if (count(statusPattern, html) !== 1 || count(homePattern, html) !== 1) {
    throw new Error(`Expected one status bar and home indicator: ${routes[i]}`);
  }
  html = html.replace(statusPattern, '').replace(homePattern, '');
  html = html.split('<div style="flex:1;padding:').join('<div class="screen-content" style="flex:1;padding:');
  html = html.split('<div style="width:100%;height:52px;').join('<div class="property-header" style="width:100%;height:52px;');
  html = html.split('<div style="display:flex;border-top:').join('<div class="property-navigation" style="display:flex;border-top:');
  html = html.split('<div style="background:#0C447C;flex:none">').join('<div class="properties-header" style="background:#0C447C;flex:none">');
  if (routes[i] === 'mypage') {
    html = html.replace(/<div\b[^>]*>本人情報の変更は「編集する」から行えます。<\/div>/g, '');
    html = html.replace(/<div\b[^>]*>\s*<button\b[^>]*>編集する<\/button><button\b[^>]*>物件一覧に戻る<\/button><\/div>/g, '');
    html = html.split('</dl>').join('</dl><button class="primary-button mypage-edit-action" type="button">本人情報を編集する</button>');
  }
  if (routes[i] === 'documents') {
    const groupPattern = /(<div style="margin:14px 0 8px;font-size:16px;font-weight:700">(?:サービスで作る書類|自分で取る書類)<\/div>)(.*?)(?=<div style="(?:margin:14px 0 8px;|margin-top:auto;))/gs;
    if (count(groupPattern, html) !== 2) throw new Error('Expected two checklist groups');
    html = html.replace(groupPattern, (whole, heading, body) => {
      const h = heading.replace('<div ', '<div class="document-group-heading" ');
      return h + '<div class="document-group">' + body + '</div>';
    });
  }
  if (routes[i] === 'top') {
    const topIllustration = b64Uri('image/svg+xml', path.join(ROOT, 'assets/top-illustration.svg'));
    html = readText(path.join(HERE, 'top.html'));
    html = html.split('{{brandMark}}').join(brandMark)
               .split('{{wordmark}}').join(wordmark)
               .split('{{topIllustration}}').join(topIllustration);
  }
  templates.push(`<template id="screen-${routes[i]}" data-title="${screen.title}">${html}</template>`);
});

function clone(prefix, replacements) {
  let src = templates.find(t => t.startsWith(prefix));
  for (const [oldS, newS] of replacements) src = src.split(oldS).join(newS);
  return src;
}
templates.push(clone('<template id="screen-create-document"',
  [['id="screen-create-document"', 'id="screen-property-info"'],
   ['data-title="S09 書類作成"', 'data-title="物件情報シート"']]));
templates.push(clone('<template id="screen-preview"',
  [['id="screen-preview"', 'id="screen-property-preview"'],
   ['data-title="S09 プレビュー確認"', 'data-title="物件情報シートのプレビュー"']]));
templates.push(clone('<template id="screen-hearing"',
  [['id="screen-hearing"', 'id="screen-hearing-confirm"'],
   ['data-title="S05 ヒアリング"', 'data-title="ヒアリングの回答を確認"']]));

templates.push(readText(path.join(HERE, 'property-register.html')).trim());
templates.push(readText(path.join(HERE, 'auth-callback.html')).trim());

const css = readText(path.join(HERE, 'style.css'));
let js = readText(path.join(HERE, 'app.js'));
const guideImages = {};
for (const name of ['guide-online-1.png', 'guide-purpose-choice.png',
                    'guide-purpose-certificate.png', 'guide-preparation.png', 'guide-login.png',
                    'guide-online-input.png', 'guide-online-2.png']) {
  const p = path.join(ROOT, 'assets', name);
  if (fs.existsSync(p)) guideImages[name] = b64Uri('image/png', p);
}
const iconDir = path.join(ROOT, 'assets/icons');
for (const name of fs.readdirSync(iconDir).filter(name => name.endsWith('.svg'))) {
  guideImages[name] = b64Uri('image/svg+xml', path.join(iconDir, name));
}
js = 'const guideImageSources = ' + JSON.stringify(guideImages) + ';\n' + js;

const output = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0C447C">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&amp;display=swap" rel="stylesheet">
<link rel="icon" type="image/svg+xml" href="${logoUri}">
<title>Akiya Compass</title>
<style>${css}</style>
</head>
<body>
<header class="site-header">
<a class="site-brand" href="#top" aria-label="Akiya Compass トップ"><img class="brand-lockup" src="${brandLogoUri}" width="222" height="40" alt="Akiya Compass"><span class="account-header-brand" aria-hidden="true">${brandMark}${wordmark}</span></a>
<nav aria-label="メインナビゲーション" hidden><a href="#properties">物件一覧</a><a href="#consultation">相談先</a><a href="#mypage">マイページ</a></nav>
</header>
<div class="app-shell">
<aside class="site-sidebar" aria-label="サイドバー" hidden>
<a class="sidebar-brand" href="#top" aria-label="Akiya Compass トップ">${brandMark}${wordmark}</a>
<nav aria-label="メインナビゲーション"><a href="#properties">物件一覧</a><a href="#consultation">相談先</a><a href="#mypage">マイページ</a></nav>
<section class="sidebar-applicant" aria-label="本人情報"><p class="sidebar-applicant-label">本人情報</p><p class="sidebar-applicant-name"></p><p class="sidebar-applicant-address"></p><a href="#mypage">マイページで直す</a></section>
</aside>
<main id="app" tabindex="-1" aria-label="Akiya Compass"></main>
</div>
<noscript>このモックを表示するにはJavaScriptを有効にしてください。</noscript>
${templates.join('\n')}
<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'AkIya Compass.html'), output, 'utf8');
console.log(`Built standalone HTML: ${templates.length} base screens with 5 hearing steps`);
