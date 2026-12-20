---
title: "Humanoitでプリーツスカートを仕立てる"
description: "Humanoitのプリーツスカートで、腰から縫い留める長さを105 mmから35 mmにすると何が変わるのか。型紙の設定から布の動きの確認、GLBへの書き出しまでを追います。"
pubDate: 2026-12-20
heroImage: "/assets/blog/2026/12/humanoit-garment-editor.webp"
tags: ["Humanoit", "3DCG", "Three.js"]
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

プリーツスカートのひだを、腰のあたりでは閉じたままにして、裾に向かって広げたい。こんなとき、ひだを何本入れるかとは別に、ウエストから何センチ縫い留めるかを決められると便利です。

Humanoitはブラウザで使う3Dキャラクターエディターです。顔や体形を整え、髪をとかし、衣装の型紙を引くところまで、一つのプロジェクトで作業できます。服を着せてから体形を変えても、別のアプリにモデルを渡さずに、もう一度服の合い具合を確かめられます。[1]

## 型紙と着用時の形を見比べる

編集画面はデスクトップ版のChromeかEdgeで開きます。最初のキャラクターを表示するには、手元のPCでファイルを準備するHumanoit Companionも必要です。[1] 初回は接続を許可する前に、確認画面のアドレスがエディターのタブと一致するかを確かめます。[2]

公式の作例では `Petite` でプロジェクトを作り、`Clothing → Library` から `Knife-pleated skirt` を追加します。`Outfit` でスカートを選んで `Pattern` を開くと、中央に着用した姿、右に前身頃と後ろ身頃の型紙が並びます。[1][4]

左の `Pleats` にはひだの本数を決める `Folds` と深さを決める `Depth` のほかに、`Stitch down` があります。作例の設定は16本、深さ28 mm、縫い留める長さ105 mmです。[4][7]

## ひだを縫い留める長さ

`Stitch down` で留めるのは重なった布同士です。スカートを体に固定するわけではありません。[9] Humanoitは折り目に沿って型紙上の位置を調べ、縫い留める範囲で折り返しを挟む2点を選びます。布のシミュレーションに渡すデータのうち、`tacks` に入るのはこの2点の距離を保つための情報です。折り目の角度と強さは `folds` に分けて記録します。[8][9]

では、縫い留める長さだけを105 mmから35 mmに変えると、何が変わるのでしょうか。Humanoitのテストには、既定のスカートと `stitch` だけを `35` にしたスカートを比べる箇所があります。35 mmのほうが `tacks` の件数が少ないことを確かめるテストです。[6][7]

ひだの本数はそのままで、布同士を留める箇所が減るわけです。ただし、テストで比べているのは計算に渡すデータです。裾がどれだけ広がるかまでは分かりません。

## 動きを確かめてから書き出す

布の動きをシミュレートするにはCompanionの追加ツールが必要です。たとえばAppleシリコン搭載のMacで型紙から作った服の動きを計算するとき、CompanionはまずMetalを試し、動作テストに失敗するとCPUで計算できるかを調べます。[3]

形を比べるなら、`Save As` で変更前のプロジェクトを残し、同じ体形とポーズで縫い留める長さだけを変えてみます。衣装を選んだら `Bake drape` で布の垂れ方を計算し、服のサイズや形を調整したあとは `Rebake` で計算し直します。[2]

`Dynamic` では立ち姿の動きを5秒間のループで確認できます。[2] 正面からはひだが開き始める位置を、横からは動いたときに裾が脚に食い込まないかを見比べると、縫い留める長さを選びやすくなります。

`Export → Rigged model` で書き出すGLBには今のポーズに合わせた服の形が残ります。布の動きをリアルタイムで計算する機能までは移りません。[2] 別のビューアーで姿を見せるにはGLBを使い、あとで型紙や体形を直せるように編集用の `.humanoit` ファイルも残しておくと安心です。[1]

配布する場合は、コードのMITライセンスとは別に、モデルやテクスチャごとの利用条件も確認してください。[5]

## 参考

- [1] [Humanoit README](https://github.com/azakhary/humanoit)
- [2] [エディターの操作と書き出し](https://github.com/azakhary/humanoit/blob/main/docs/editor.md)
- [3] [Companionの役割と動作環境](https://github.com/azakhary/humanoit/blob/main/docs/companion.md)
- [4] [プリーツスカートの編集画面](https://github.com/azakhary/humanoit/blob/main/docs/images/pattern.webp)
- [5] [素材ごとのライセンス](https://github.com/azakhary/humanoit/blob/main/LICENSES.md)
- [6] [プリーツのテスト](https://github.com/azakhary/humanoit/blob/29ef3b4d429ff6211194d36fe369158e784d0e1c/tests/clothing/pleats.test.mjs)
- [7] [スカートの初期設定](https://github.com/azakhary/humanoit/blob/29ef3b4d429ff6211194d36fe369158e784d0e1c/src/clothing/pleated-skirt.js)
- [8] [シミュレーションの入力データ](https://github.com/azakhary/humanoit/blob/29ef3b4d429ff6211194d36fe369158e784d0e1c/src/clothing/nedo.js)
- [9] [折り目と縫い留めの計算](https://github.com/azakhary/humanoit/blob/29ef3b4d429ff6211194d36fe369158e784d0e1c/src/clothing/pleat-physics.js)
