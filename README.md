# AkiyaCompass
AWS企業プロジェクト：若きクリエイター展に向けて

相続で空き家を取得した所有者が、空き家バンク登録の「準備」を進めるためのWebアプリのモックです。

## 見る
GitHub Pagesで公開しています。スマホでもそのまま開けます。
URL： https://rei5075.github.io/AkiyaCompass/

## 構成
- `index.html` … 公開されるモック本体（生成物。直接編集しない）
- `mock-source/` … 制作の正本
  - `app.js` / `screens.json` / `style.css` / `top.html`
  - `build.ps1` … 正本から単体HTMLを生成する
  - `DESIGN-SYSTEM.md` … デザインの正本ルール（画面を作る・直すときは必ず従う）
  - `VALIDATION.md` … 入力検証の仕様
- `assets/` … ロゴとガイド画像（build.ps1が生成時に読み込む）

## 更新のしかた
1. `mock-source/` を編集する
2. `build.ps1` を実行して単体HTMLを生成する
3. 生成されたHTMLを、リポジトリ直下の `index.html` に上書きコピーする
4. commit して push する（数分でPagesに反映される）

※ `index.html` へのコピー忘れが一番起きやすいミス。push前に必ず確認する。
