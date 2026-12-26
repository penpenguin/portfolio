---
title: "llama.cppのTQ1_0対応でMacの推論はどこが速くなったのか"
description: "M5 Proで約9.7倍になったのは入力の処理速度です。llama.cppのMetal実装とLoyal 6GBの測定結果を読み解き、生成速度とビルドの条件を確かめます。"
pubDate: 2026-12-26
heroImage: "/assets/blog/2026/12/llama-cpp-metal-tq1.webp"
tags: ["llama.cpp", "Metal", "Apple Silicon", "GGUF"]
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

MacでローカルLLMを使うとき、質問を読み終えるまでの時間と、回答が画面に流れてくる速さは別です。llama.cppの[PR #35093](https://github.com/ggml-org/llama.cpp/pull/35093)では、M5 Proで入力の処理速度が最大約9.7倍になりました。同じ測定で回答の生成速度は約1.9倍です。

このPRで変わったのは、三値に量子化した重みを使う行列積の計算場所です。従来はMetalを有効にしても、`TQ1_0` 形式の `MUL_MAT` と `MUL_MAT_ID` はCPUで計算していました。プレリリースの [b13542](https://github.com/ggml-org/llama.cpp/releases/tag/b13542) には、この計算をGPUで実行するMetalカーネルが入っています。

## 1バイトから取り出す5個の重み

`TQ1_0` では、−1、0、+1のいずれかにブロック共通の倍率を掛けて重みを表します。三値を5個並べた組み合わせは243通り。1バイトに収まる数です。

1ブロックに入る重みは256個です。先頭の240個は1バイトに5個ずつ、残りの16個は4個ずつ格納します。倍率の2バイトを含めて計54バイト、重み1個あたり1.6875ビットです。

面白いのは、先頭の1バイトに入る5個が隣り合っていないことです。行列とベクトルを掛けるMetalカーネルで `qs[0]` から取り出すのは、先頭を0として0、32、64、96、128番目の値です。GPUは入力ベクトルの同じ位置の値をそれぞれに掛けて足し合わせ、ブロックの倍率を掛けます。三値の取り出しから積和計算までを同じカーネルで済ませています。

## 入力と生成を秒数で比べる

PRの著者はメモリ24 GBのM5 Proで、Qwen3.8-27BをベースにしたLoyal 6GBの処理速度を測りました。表は `llama-bench` で各テストを2回ずつ繰り返した平均値です。単位はトークン毎秒です。

| テスト           | 変更前 | 変更後の1回目 | 変更後の2回目 |
| ---------------- | -----: | ------------: | ------------: |
| 入力処理 `pp128` |  19.29 |        179.90 |        186.44 |
| 生成 `tg64`      |   6.50 |         12.57 |         12.47 |

変更後の2回目を例に、トークン数を処理速度で割ってみます。128トークンの入力処理は `128 ÷ 186.44` で約0.69秒。変更前は約6.64秒です。一方、64トークンの生成は約9.85秒から約5.13秒に縮まりました。

モデルが扱える文脈の長さは262Kトークンですが、この測定で入力したのは128トークンです。しかも、PRの指定 `-p 128 -n 64` では入力と生成を別々に測ります。上の秒数を足しても、質問を送ってから回答が届き終わるまでの実測時間にはなりません。128トークンを入力した直後に64トークンを生成するテストには `-pg 128,64` を使います。

## Loyal 6GBを試す前に

Loyal 6GBは重みの保存時に座標系を回転させているため、読み込み時に対応する変換が必要です。PRの測定では配布元の `explicit-post` パッチも使っています。

ところが、配布元がパッチの適用先に指定したコミット `1f1e6cb` では、Metalで行列積を計算できるかどうかの判定で `TQ1_0` に対して `false` を返します。配布パッチもMetalの実装を変更しません。配布手順どおりにビルドするだけでは表の「変更後」と同じ条件にはなりません。

手元のMacで速度を比べるなら、まずモデル固有の変換と `TQ1_0` のMetal対応が両方入っているかを確かめます。そのうえで、長い資料を読ませるなら入力長を変えて `pp` を、回答が出始めてからの速さを知りたいなら `tg` を比べると、どこで待っているのかを切り分けられます。

## 参考

- [llama.cppのMetalカーネルと測定結果](https://github.com/ggml-org/llama.cpp/pull/35093)
- [TQ1_0のブロック定義](https://github.com/ggml-org/llama.cpp/blob/8f504eec6c21bf13002fb32ffde8996deb14744f/ggml/src/ggml-common.h#L298-L304)
- [行列とベクトルの積を計算するMetalカーネル](https://github.com/ggml-org/llama.cpp/blob/8f504eec6c21bf13002fb32ffde8996deb14744f/ggml/src/ggml-metal/kernels/mul_mv.metal#L3519-L3606)
- [llama-benchのテストの種類](https://github.com/ggml-org/llama.cpp/blob/8f504eec6c21bf13002fb32ffde8996deb14744f/tools/llama-bench/README.md#syntax)
- [Loyal 6GBの実行手順](https://huggingface.co/LoyalAI/loyal-6gb/blob/5a1e0aadca6e25468146e0ef18e1f191102de693/README.md#quick-start)
- [配布元が指定するコミットとパッチ](https://huggingface.co/LoyalAI/loyal-6gb/tree/5a1e0aadca6e25468146e0ef18e1f191102de693/runtime)
- [指定コミットのMetal対応判定](https://github.com/ggml-org/llama.cpp/blob/1f1e6cb26a478c772d8d1c1d456f62ecd1a3be6c/ggml/src/ggml-metal/ggml-metal-device.m#L1533-L1537)
