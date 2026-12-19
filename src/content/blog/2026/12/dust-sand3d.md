---
title: "Dustが生成した石塔の入口を広げると、扉の金具はどうなる？"
description: "SandflowのDustが生成した石塔を例に、扉と金具の寸法がどこで決まるかを追います。ComfyUIで生成したコードを残し、形を直してからGLBに書き出す手順も紹介します。"
pubDate: 2026-12-19
heroImage: "/assets/blog/2026/12/dust-sand3d.webp"
tags: ["Dust", "Sand3D", "Python", "ComfyUI"]
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

石塔の大きさも、積み上げた石の数もそのままで、入口だけを広げたい。SandflowのDustが生成した石塔には、入口を作る `arched_doorway` という関数があります。[1]

Dustは画像や文章をもとに、3Dモデルを組み立てるPythonコードを生成します。[4] コードの中で使うのは、BlenderのPython APIをもとにしたライブラリ「Sand3D」です。[5] 出力形式に `parts` を選ぶと部品ごとに関数が分かれ、`flat` を選ぶとCADのように一つの立体に加工を重ねる形になります。[4]

## 石塔の扉と金具の幅を比べる

公式サイトの「Sandstone castle tower」には、Dust 9Bが書いた `sandstone_castle_tower.py` が載っています。先頭の関数で台座や塔の本体、入口、階段などの配置を決めています。[1]

そこから呼び出す `arched_doorway` の引数のうち、`w` は石枠を含む幅、`jamb` は左右それぞれの枠の太さです。開口部の輪郭 `inner` の左下のX座標は `-w / 2 + jamb`、右下は `w / 2 - jamb` です。この輪郭で石枠をくり抜き、同じ輪郭を押し出して木の扉も作ります。[1]

一方、扉を横切る帯状の金具は `s3d.box('door_strap', 820, 35, 65)` で作ります。名前に続く引数は幅、奥行き、高さの順で、幅は820 mmに固定されています。[1][8]

公式サイトで配布している石塔のGLBファイルからも、扉と金具の頂点を読み出してみました。[10] 木の扉 `closed_wood_door` と上下の金具 `door_strap.001`、`door_strap.002` は、どれも部品ごとの座標でXの最小値が−410、最大値が410でした。

では、石枠を含む幅だけを変えるとどうなるでしょうか。左右の枠の太さはそれぞれ240 mmに保ち、公開コードの式に既定値と比較用の値を代入しました。

| 石枠を含む幅 `w`   | 扉の下端 `w - 2 * jamb` | 金具の幅 |
| ------------------ | ----------------------- | -------- |
| 1,300 mm（既定値） | 820 mm                  | 820 mm   |
| 1,500 mm（比較用） | 1,020 mm                | 820 mm   |

扉は200 mm広がりますが、金具は元の長さのままです。扉の両端まで金具を届かせたいなら、`s3d.box` に渡す幅も `820` から `w - 2 * jamb` に変えるのが一案です。変更後の値は式から求めたもので、立体を再生成して取り付け位置まで確かめたわけではありません。

## ComfyUIで生成したコードを再利用する

ComfyUI用の公式テンプレート `dust_image_to_glb` で使うのは、付属のティーポットの画像 `dust_example_teapot.png` です。[9] `Dust Views` が画像を整え、`Dust Generate (Image)` が `parts` 形式のコードを生成します。[2][6]

`Previews` をダブルクリックして開くと、`Program` にDustが生成したコードが表示されます。[9] これは `Sand3D Execute` に渡したものと同じコードです。[6] 実行に成功すると `SaveGLB` が3Dモデルを `ComfyUI/output/3d/` に保存します。[2][6] 後で寸法を直すなら、`Program` の内容も別に保存しておきます。

`Sand3D Execute` の `program` は複数行の文字列を受け取ります。[7] 生成ノードとの接続を外し、編集したコードを直接渡せば、Dustにもう一度書かせずに形を作り直せます。生成コードは実行前に検査され、別プロセスで動きますが、Blender自体の脆弱性までは防げません。[2]

## 全体の大きさを変える場合

Dustの論文によると、学習時には見た目や形状に加え、部品のつながりや実寸も評価しています。[3] ComfyUIでは `largest_dimension` で最長辺をミリメートル単位で指定でき、値が0ならDustが大きさを決めます。[2]

ただし、`largest_dimension` は形の設計にも影響します。[2] 塔を同じ比率のまま小さくしたいだけなら、書き出したGLBを縮小するほうが素直です。入口だけを広げるなら、コードの中で `w` を使う箇所だけでなく、元の扉の幅 `820` を直接書いた箇所も探すと、金具のように調整が必要な部品を見つけられます。

## 参考

- [1] [Sandflow「Dust 9B」石塔の生成例](https://sandflow.ai/dust/)
- [2] [Dust for ComfyUI](https://github.com/Sandflow-ai/comfyui-dust)
- [3] [Dust: Small Open Models That Write 3D Assets as Code](https://arxiv.org/abs/2612.20963)
- [4] [Dust 9Bのモデルカード](https://huggingface.co/Sandflow/dust-research-v1-9b)
- [5] [Sand3Dのライブラリ](https://github.com/Sandflow-ai/sand3d)
- [6] [画像からGLBを作る公式ワークフロー](https://github.com/Sandflow-ai/comfyui-dust/blob/f8e4e27d0223bf06ceb3b13ec54a0f1e89e71abe/example_workflows/api/dust_image_to_glb.json)
- [7] [Sand3D Executeの実装](https://github.com/Sandflow-ai/comfyui-dust/blob/f8e4e27d0223bf06ceb3b13ec54a0f1e89e71abe/nodes_execute.py)
- [8] [Sand3D APIの引数と単位](https://sand3d.sandflow.ai/api.html)
- [9] [ComfyUIの画面で開くテンプレート](https://github.com/Sandflow-ai/comfyui-dust/blob/f8e4e27d0223bf06ceb3b13ec54a0f1e89e71abe/example_workflows/dust_image_to_glb.json)
- [10] [Sandflowが配布する石塔の3Dモデル（GLB）](https://sandflow.ai/v2/dust/glb/dust-sandstone-tower.glb)
