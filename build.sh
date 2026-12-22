#!/bin/bash
# Akiya Compass Mac用ビルド（学校のMacBook向け）
# 置き場所: リポジトリの直下（index.html と同じ場所）
# 使い方: VS Codeのターミナルで  bash build.sh
set -e
cd "$(dirname "$0")"

if [ ! -f mock-source/build.js ]; then
  echo "mock-source/build.js がありません。先に build.js を mock-source/ に入れてください。"
  exit 1
fi

if command -v node >/dev/null 2>&1; then
  node mock-source/build.js
else
  ELECTRON="$(find /private/var/folders -path "*Visual Studio Code.app/Contents/MacOS/Electron" 2>/dev/null | head -1)"
  if [ -z "$ELECTRON" ]; then
    echo "VS Codeが見つかりません。VS Codeを起動した状態でもう一度実行してください。"
    exit 1
  fi
  ELECTRON_RUN_AS_NODE=1 "$ELECTRON" mock-source/build.js
fi

# 生成物を index.html に上書きし、生成ファイル自体は残さない
# （残すと GitHub Desktop に出てきて、間違えてコミットしやすいため）
cp "AkIya Compass.html" index.html
rm "AkIya Compass.html"
echo "ビルド完了。index.html を更新しました。GitHub Desktopで変更を確認してコミットしてください。"
