---
title: '390pxでも768pxでも収まるカードがはみ出すのはどこか。verissでCSSを検査する'
description: '画面幅が600pxになるとカードの幅を640pxに固定する例で、verissが返す違反の範囲を読み解きます。Chromeでも境目の前後を測りました。'
pubDate: 2026-12-25
heroImage: '/assets/blog/2026/12/veriss-viewport-range.webp'
tags: ['CSS', 'veriss', 'テスト']
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

画面幅が390pxのときも768pxのときも、カードは画面に収まっていました。ところが、その間の620pxでは右端が20pxはみ出しました。390pxと768pxのスクリーンショットを見比べても、このはみ出しは写っていません。

verissはHTMLとCSSを読み、ブラウザーを開かずにレイアウトを検査するツールです。画面幅の下限と上限を渡すと、その間のどこで要素が収まらなくなるかを区間で返します。レスポンシブなページを作るとき、この区間をもとにブラウザーで表示を確かめる幅を選べます。

## カードの幅を固定する条件

公式READMEの `analyzeHTML` の例をもとに、メディアクエリで幅が変わるカードを用意しました。中身は空で、ページの余白はゼロです。カードは親要素の幅いっぱいに広がり、画面幅が600px以上になると640pxに固定されます。

Node.js 24以上の環境で `npm install --save-exact veriss@0.3.1` を実行し、次のコードを `check.mjs` に保存します。コマンドの引数で固定幅に切り替える画面幅 `start` を指定します。検査する範囲は幅320〜1024px、高さ800pxです。

```js
import assert from 'node:assert/strict';
import { analyzeHTML } from 'veriss/html';

const start = Number(process.argv[2]);
const html =
  '<!doctype html><html lang="ja"><body><main class="card"></main></body></html>';
const report = analyzeHTML(html, {
  name: 'Card',
  css: `html, body { margin: 0 }
        .card { width: 100%; height: 80px }
        @media (min-width: ${start}px) { .card { width: 640px } }`,
  viewport: { min: 320, max: 1024, height: { min: 800, max: 800 } },
});
const issue = report.diagnostics.find((d) => d.code === 'E_LAYOUT_ITEM_SIZE');
console.log(report.status, issue?.range);
assert.equal(report.status, 'verified');
```

## 違反が始まる幅と終わる幅

`node check.mjs 600` を実行すると、verissの判定は `violated` でした。`verified` を期待する最後のアサーションが失敗し、終了コードは1になりました。失敗の直前に出力したのが、カードに必要な幅を確保できないという診断 `E_LAYOUT_ITEM_SIZE` の `range` です。

```text
violated {
  min: 600,
  max: 640,
  minInclusive: true,
  maxInclusive: false,
  minExact: '600',
  maxExact: '640'
}
```

`minInclusive: true` と `maxInclusive: false` を合わせて読むと、違反の範囲は **600px以上640px未満** です。600pxでメディアクエリが有効になった瞬間、カードの右端は画面から40px出ます。そこから画面を広げてもカードの幅は変わらず、640pxでちょうど収まります。

Chromeでも同じHTMLとCSSを表示し、`document.documentElement.scrollWidth - innerWidth` で横にはみ出した幅を測りました。verissが返した区間の両端で、次のように値が変わりました。

| 画面幅 | はみ出した幅 |
| ------ | ------------ |
| 599px  | 0px          |
| 600px  | 40px         |
| 620px  | 20px         |
| 639px  | 1px          |
| 640px  | 0px          |

## 固定幅への切り替えを遅らせる

このカードの上限を640pxにしたいなら、画面幅が640pxに達するまで `width: 100%` のままで構いません。`node check.mjs 640` で切り替える位置だけを変えると、出力は `verified undefined` で終了コードは0でした。`undefined` は `find` で該当する診断が見つからなかったためです。Chromeでも表に挙げたすべての幅ではみ出しがなくなりました。

ただし、今回 `verified` になったのは余白も中身もないカードです。親要素に左右の余白があれば、画面幅が640pxでもカードに使える幅はそれより狭くなります。実際のページでこの差を調べるには、カードを囲む親要素とそのCSSもverissに渡します。

この例でアサーションが失敗するのは `violated` のときだけではありません。verissが対応していないCSSを使い、判定が `unknown` になったときも同じです。`violated` なら指摘された幅で表示を再現し、`unknown` なら判定できなかった理由を読んで、ブラウザーで確かめる箇所を絞れます。

## 参考

- [veriss v0.3.1 日本語README](https://github.com/mizchi/veriss/blob/v0.3.1/README.ja.md)
- [verissで判定できる書き方](https://github.com/mizchi/veriss/blob/v0.3.1/docs/safe-subset.md)
- [HTMLアダプターの実装](https://github.com/mizchi/veriss/blob/v0.3.1/packages/veriss/src/html.mjs)
