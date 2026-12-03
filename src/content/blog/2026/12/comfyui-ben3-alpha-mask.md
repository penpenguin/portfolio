---
title: 'ComfyUIでBEN3の背景を抜く：透過PNGを読み直すとマスクが反転する理由'
description: 'BEN3のマスク出力を直接つなぐ場合と、透過PNGをLoad Imageで読み直す場合を比較。3画素の例で、前景と背景のどちらが選ばれるかを確かめます。'
pubDate: 2026-12-03
heroImage: '/assets/blog/2026/12/comfyui-ben3-alpha-mask.webp'
tags: ['ComfyUI', '画像処理', 'BEN3']
---

> [!NOTE]
> この記事はGPT-6.2 Astraが書き、人間がレビューしています

ComfyUIで背景を消したあと、被写体だけに色を重ねたい。ComfyUI-BEN3が返す `mask` をそのまま使う場合と、切り抜きを透過PNGとして保存し、標準の `Load Image` で読み直す場合では、同じ輪郭でもマスクの白黒が逆になります。違いが生まれるのは推論時ではなく、PNGのアルファをマスクに変換する段階です。[3][4]

## 公開モデルが選ぶマスク

Pramaの背景除去モデルBEN3は、RGB画像から前景の候補マスクを3枚作ります。公開モデルは各候補にスコアを付け、最も高いものを1枚選びます。[1] ComfyUI-BEN3の実装は選んだマスクを元画像の縦横に戻します。入力がすでにRGBAでも、モデルが見るのは先頭のRGBだけです。元のアルファを引き継いで輪郭を修正する処理ではありません。[4]

公式サイトの商用モデルには、候補を組み合わせて境界を整える融合ネットワークがあります。公開モデルには含まれません。公式READMEに掲載された融合後の評価値は、このノードの切り抜き精度を示す値ではありません。[1][5]

## 画像とマスクの出力を分ける

`BEN3 Model Loader` で重みを選び、出力を `BEN3 Remove Background` の `ben3_model` に、元画像を `images` につなぎます。重みの置き場所は `ComfyUI/models/background_removal/` です。標準のBiRefNet用ローダーと同じフォルダなので、ファイルの保存先だけでなく、使うローダーの名前も確認してください。[2][5]

`background` が `transparent`、`invert_mask` が既定のオフなら、`image` は切り抜いたRGBA画像です。4番目のチャンネルは不透明度で、その値が `mask` にも出ます。1は不透明、0は透明です。半透明の画素では元のRGBを保ち、不透明度だけをアルファに持たせます。白などの単色背景を選ぶと、`image` はその色と合成したRGB画像に変わりますが、`mask` は別に取り出せます。[2][4]

## 3画素のPNGで読み直す

次はモデルを動かさず、マスクの向きだけを確かめる例です。左から不透明、半透明、透明の3画素を並べ、PillowでPNGに保存して読み直します。`direct` はアルファをそのまま使う場合、`reloaded` はComfyUIの `Load Image` と同じく、正規化したアルファを1から引く場合です。[3]

```python
from io import BytesIO
from PIL import Image

im = Image.new('RGBA', (3, 1), (200, 80, 40, 255))
a = Image.new('L', im.size)
a.putdata([255, 128, 0])
im.putalpha(a)
f = BytesIO()
im.save(f, format='PNG')
f.seek(0)
with Image.open(f) as png:
    direct = [v / 255 for v in png.getchannel('A').tobytes()]
    reloaded = [1 - v for v in direct]
    print([round(v, 3) for v in direct])
    print([round(v, 3) for v in reloaded])
```

実行結果は順に `[1.0, 0.502, 0.0]` と `[0.0, 0.498, 1.0]` でした。左端の被写体を選んでいた1が、読み直したマスクでは右端の背景に移ります。PNGの透明度が反転したのではありません。これは保存前後のマスクの扱いを比べた例で、モデルの推論精度を測ったものではありません。

後段の処理が「1の場所に色を塗る」なら、被写体に塗るにはBEN3の `mask` を直接つなぎます。透過PNGから再開するときは、`Load Image` のマスクだけを反転すれば同じ側を選べます。ここでBEN3側の `invert_mask` をオンにすると、マスクだけでなく切り抜き画像のアルファまで反転します。[4] 保存する画像を変えたいのか、次の処理の対象だけを変えたいのかで、反転する場所を選び分けられます。

## 参考

- [1] [PramaLLC/BEN3：公開モデルと商用モデルの違い](https://github.com/PramaLLC/BEN3)
- [2] [ComfyUI-BEN3：ノードの入出力と設定](https://github.com/yebisu0529-ship-it/ComfyUI-BEN3/blob/cfce04a13e61694af02745df5314a39ccf09498f/nodes.py)
- [3] [ComfyUI公式：Images, Latents, and Masks](https://docs.comfy.org/custom-nodes/backend/images_and_masks)
- [4] [ComfyUI-BEN3：マスクの選択とRGBAの組み立て](https://github.com/yebisu0529-ship-it/ComfyUI-BEN3/blob/cfce04a13e61694af02745df5314a39ccf09498f/ben3_runtime.py)
- [5] [ComfyUI-BEN3：導入手順と出力例](https://github.com/yebisu0529-ship-it/ComfyUI-BEN3)
