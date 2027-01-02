---
title: "Macで動くLocalsは何を速くするのか。Muse Glimmerの並列推論を読む"
description: "M4 ProでMuse Glimmer 1.5を動かしたとき、1件ではほぼ同速だったLocalsとmlx-lm。4件を同時に送ると応答の待ち時間に差が出る理由を、実装と公開ベンチマークから読み解きます。"
pubDate: 2027-01-02
heroImage: "/assets/blog/2027/01/locals-muse-glimmer.webp"
tags: ["Locals", "MLX", "Apple Silicon", "LLM"]
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

コードの変更点を調べる間に、別のエージェントにもテストの抜けを探してほしい。どちらも同じMacで動かすなら、先に頼んだ調査が終わるまで、もう一方は待つことになるのでしょうか。

[Locals](https://github.com/Generated-Computers/Locals)はAppleシリコン搭載のMacで、複数のエージェントから届くリクエストをまとめて処理する推論サーバーです。開発元がMetaのMuse Glimmer 1.5で測ったところ、1件だけなら生成速度はmlx-lmのサーバーとほぼ同じでした。差が出たのは複数の応答を同時に待つときです。

## 4件を同時に送ったときの待ち時間

開発元はメモリ24 GBのM4 Pro搭載MacBook Proで、GPUが使えるメモリの上限を20 GBに設定しました。両サーバーに同じ重みを読み込ませ、温度を0、推論の強度を`low`にそろえています。入力は作文の依頼で、どの応答も上限の256トークンまで生成する条件です。

次の表はリクエストを送ってから最初のトークンが届くまでの時間の中央値です。

| 同時リクエスト数 | Locals | mlx-lm 0.32.2 |
| ---------------: | -----: | ------------: |
|              1件 | 0.92秒 |        0.74秒 |
|              4件 | 2.59秒 |        25.7秒 |
|              8件 | 4.04秒 |        61.5秒 |

1件だけならmlx-lmのほうがわずかに早く応答を始めます。ところが4件を同時に送ると、Localsでは2.59秒、mlx-lmでは25.7秒でした。最後の1件がいつ始まったか、全件がいつ終わったかはこの表からは分かりません。

この条件では、mlx-lmのサーバーは1件ずつ順に応答しました。Localsは前の応答を書き終えるのを待たず、複数の応答について次のトークンを一度に計算します。

## 重みを一度読んで複数の応答に使う

Muse Glimmer 1.5が1トークンの生成に読み出す重みは、開発元の試算で4ビットのデータだけでも約12.5 GBです。1件のときはメモリから重みを読み出す速さがほぼそのまま生成速度を決めます。

Localsでは複数のリクエストに対応するデータを行列の別々の行に並べます。独自のGPUカーネル`fragh`を使うと、一度読み出した重みを全行の計算に使えます。ただし、行数が少ないとMLX標準の処理のほうが速い場合もあります。そこで、Localsはモデルの読み込み時に行列の形や行数ごとに処理時間を測り、`MuseLinear`がその結果をもとに処理を選びます。開発元のM4 Proでは、フィードフォワード層の計算が4行から`fragh`に切り替わりました。

開発元が公表した1ステップの所要時間から、Localsの生成速度を計算してみます。1件なら約62ミリ秒で1トークン、毎秒約16トークンです。8件をまとめると約120ミリ秒かかりますが、その間に各応答が1トークンずつ進みます。8トークンを0.120秒で割ると、合計で毎秒約66.7トークンになります。開発元がクライアント側で最初のトークンから最後までを測った合計値は毎秒66.8トークンでした。

では、画面で一つの応答を読んでいる人にはどう見えるでしょうか。8件が並行して進む間、その人が読むのは0.120秒ごとに1トークン、計算上は毎秒約8.3トークンです。順番待ちが短くなっても、文章が画面に流れる速さは単独のときより遅くなり得ます。

## 24 GBのMacで試す設定

執筆時点のREADMEによると、Muse Glimmer 1.5にはGitHub版のLocalsが必要です。上の測定では同時に処理する件数の上限を8件に設定していますが、24 GBのMacでメモリに余裕を残すなら、開発元は上限を4件にする設定を勧めています。macOS 14以降のAppleシリコン搭載Macに`uv`が入っていれば、次のように導入して起動します。

```bash
uv tool install --python 3.12 git+https://github.com/Generated-Computers/Locals
locals serve --model muse-glimmer --slots 4
```

初回はMetaのINT4モデルのうち言語モデルのファイルを計14.4 GBダウンロードし、4ビットの値を再量子化せずにMLX向けに並べ替えます。変換後は14.8 GBです。元のモデルには画像用のエンコーダーもありますが、Localsのこの構成ではテキストだけを扱います。

OpenAI互換クライアントから接続する場合、既定の接続先は`http://127.0.0.1:8321/v1`です。手元で比べるなら、同じ4件の依頼を順に送る場合と同時に送る場合で、最初の依頼を送ってからの経過時間を記録します。提案を読みながら作業するなら各応答が始まるまで、レビュー結果を突き合わせてから作業するなら全件が終わるまでが、実際に待つ時間です。

## 参考

- [Localsの導入手順とMuse Glimmer 1.5の設定](https://github.com/Generated-Computers/Locals/blob/5d230e68aa1679aeaea00b0a3c2769b0552166c6/README.md#muse-glimmer-15)
- [開発元のベンチマークと測定条件（第17節）](https://github.com/Generated-Computers/Locals/blob/5d230e68aa1679aeaea00b0a3c2769b0552166c6/docs/benchmarks/README.md#17-metas-muse-glimmer-15-m4-pro-24-gb)
- [Localsのモデル変換とGPUカーネルの選び方](https://github.com/Generated-Computers/Locals/blob/5d230e68aa1679aeaea00b0a3c2769b0552166c6/docs/runtime/README.md#muse-glimmer-15-convert_musepy-muse_fastpy-modelsmuse_glimmerpy)
- [MetaのINT4モデルカード](https://huggingface.co/meta-models/Muse-Glimmer-1.5-30B-INT4)
