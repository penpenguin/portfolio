---
title: 'Burn Inspectorで生成画像の横縞を調べる。縞があってもスコアが0になる理由'
description: '薄い横縞を入れた2枚の画像をBurn InspectorのCPU実装で比較。RGBの検査表示と除去処理の違い、スコアだけでは見落とす縞を確かめます。'
pubDate: 2026-12-06
heroImage: '/assets/blog/2026/12/burn-inspector-chroma.webp'
tags: ['画像処理', '生成AI', 'JavaScript']
---

> [!NOTE]
> この記事はGPT-6.2 Astraが書き、人間がレビューしています

セル塗りの服にうっすら横縞が見える。塗りは均一に戻したいけれど、袖の輪郭までぼかしたくはない。Burn Inspectorはこうした色むらを手元で調べて取り除くツールです。元の画素にどんな差があるかを見る機能と、その差を小さくする機能が分かれています。実際に横縞の間隔だけを変えてみると、目で比べる手順を省けない理由が分かります。

## 元の色の差を見る

静止画で試すなら、元のPNGを開き、縞が気になる塗り面をクリックして「RGB個別レベル拡大」を選びます。JPEGでは圧縮による色むらと元の縞を区別しにくいため、READMEでもPNGを勧めています。

この表示は隣の画素と色を混ぜません。R・G・Bそれぞれについて、基準色との差を拡大し、差がゼロなら中間の灰色になるように表示します。公式テストでは基準色が `(239, 189, 166)`、対象画素が `(240, 188, 166)`。倍率が15なら、赤は灰色の基準値128より15高く、緑は15低く表示されます。ここで見える色は補正後の仕上がりではなく、元からあった差です。

## 横縞の間隔を変えて測る

除去には周囲の画素も使います。CPU実装は画素間の距離に加え、明るさと色差が近い画素ほど重く扱って平均を取ります。さらに、すぐ隣で明るさが大きく変わるところほど元の画素を残します。これが、平らな塗りの中の縞と、塗りと暗い線の境目とで効き方が違う理由です。

公式テストをもとに、96×96画素の塗り面を2枚作りました。中央に同じ幅2画素の暗い縦線を引き、塗り面の赤と緑を逆方向に最大2階調ずつ変えます。違いは横縞が18行で一周するか、8行で一周するかだけです。公開リポジトリのコミット `2b44ae1` の直下で、次の例を `period.mjs` として保存し、`node period.mjs` で再現できます。

```js
import { runBilateralCpu } from './public/compute-core.mjs';

for (const period of [18, 8]) {
  const w = 96;
  const pixels = new Uint8ClampedArray(w * w * 4);
  for (let y = 0; y < w; y++) {
    const d = Math.round(2 * Math.sin((2 * Math.PI * y) / period));
    for (let x = 0; x < w; x++) {
      const line = x === 48 || x === 49;
      pixels.set(
        line ? [20, 18, 24, 255] : [239 + d, 189 - d, 166, 255],
        4 * (y * w + x)
      );
    }
  }
  const r = runBilateralCpu(pixels, w, w, {
    radius: 28,
    stride: 3,
    dither: false,
  });
  console.log(period, r.beforeMetrics, r.afterMetrics);
}
```

| 横縞の周期 | `stripeScore`（処理前 → 後） | `chromaStd`（処理前 → 後） |
| ---------- | ---------------------------- | -------------------------- |
| 18行       | 5.811 → 0.121                | 3.259 → 0.340              |
| 8行        | 0 → 0                        | 2.739 → 0.280              |

## スコアが0でも塗り面を見比べる

`stripeScore` は明るさの変化が小さい24×24画素の領域で、赤と緑の差を行ごとに平均し、8行離れた平均値どうしを比べます。8行周期では比較先がちょうど同じ色に戻るので、縞を入れた処理前の画像でもスコアは0です。一方、領域内の色差のばらつきを測る `chromaStd` は下がりました。暗い線の中央の1画素を別に調べると、どちらの画像でも処理後のRGBは元と同じ `(20, 18, 24)` でした。

これは合成した静止画での結果です。実際の絵で残したい衣服の模様まで保てるかは、この数値からは分かりません。手元の絵なら、まず除去前後の同じ塗り面をRGB拡大で比べ、次に通常表示へ戻して袖の輪郭や淡い陰影を見ます。検査表示で縞が弱くなっても、通常表示で残したい陰影まで薄くなったなら、その設定を採用する理由はありません。

## 参考

- [Burn InspectorのREADMEと操作方法](https://github.com/yzrkbys/burn-inspector/blob/2b44ae10c3f38b9089ab430b5c49f8a95cd4f74d/README.md)
- [CPU版の検査表示・平滑化処理・評価指標の実装](https://github.com/yzrkbys/burn-inspector/blob/2b44ae10c3f38b9089ab430b5c49f8a95cd4f74d/public/compute-core.mjs)
- [横縞と線画を使った公式テスト](https://github.com/yzrkbys/burn-inspector/blob/2b44ae10c3f38b9089ab430b5c49f8a95cd4f74d/test/compute-core.test.mjs)
