# ドット絵パーティゲーム（仮）

同じ日に生まれたきょうだいになって、5歳から65歳までの人生を競う、ドット絵のパーティゲーム。2〜4人が、それぞれのPCやタブレットのブラウザで、合言葉で集まって遊びます。ひとりでも、コンピューターのきょうだいと遊べます。

## 始め方

Node.js 24以上が必要です。

```sh
npm ci
npm run dev           # 画面を開く
npm run dev:room      # 友達と遊ぶ部屋も動かす（先に npm run build）
npm run check         # 画面テスト以外のCI検査を実行する
npm run test:screens  # 画面を実際に開いて確かめる
```

- [開発の進め方](docs/development.md)
- [用語集](docs/glossary.md)
