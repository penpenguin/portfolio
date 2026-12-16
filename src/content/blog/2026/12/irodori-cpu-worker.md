---
title: 'irodori-cpuで日本語を読み上げるとき、最初の音はいつ届くのか'
description: 'irodori-cpuのworkerは音声を1秒分ずつ返します。公式の応答例と実装から、音声を分割するタイミングと、会話アプリで測りたい待ち時間を整理します。'
pubDate: 2026-12-16
heroImage: '/assets/blog/2026/12/irodori-cpu-worker.webp'
tags: ['音声合成', 'Irodori-TTS', 'Linux']
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

チャットの返事を読み上げるとき、長い返事でも最初の1秒分ができたところで再生を始められるでしょうか。日本語の音声合成モデル Irodori-TTS をCPUだけで動かす `irodori-cpu` には、音声を1秒分ずつ返す `worker` があります。[1][3]

ところが、v0.1.7の `worker` が最初の音声を送るのは、リクエスト全文の合成が終わってからです。1秒というのは一度に送る音声の長さで、送信の間隔でも、再生までの待ち時間でもありません。[6]

## 一文をworkerに渡す

v0.1.7の配布バイナリはLinux x64向けで、glibc 2.34以降が必要です。[2] 読み上げた結果をWAVファイルに保存するなら `say` を使います。アプリから何度も読み上げを頼むなら、モデルを読み込んだまま次の入力を待つ `worker` が使えます。[1][3]

たとえば `irodori-cpu worker irodori-tts-v5-mf` で起動し、標準出力に `ready` が届いたら、標準入力に次のようなJSONを1行で送ります。公式の例をもとに、録音を用意せず声の選択をモデルに任せる `none` を指定しました。[3][4]

```text
{"type":"synthesize","id":"1","text":"こんにちは。","voice":"none"}
```

合成に成功すると、同じ `id` の `chunk` が届き、最後に `end` が来ます。各 `chunk` の `pcm` はBase64で符号化した音声データです。デコードすると、符号付き16ビットのモノラル音声がリトルエンディアンで得られます。[3]

## 1.9秒の音声を受け取る例

公式資料の応答例では、`ready` の `model.sample_rate` は48,000、`end` の `samples` は91,200です。[3] 実装では `synth.synthesize` が返した音声全体を16ビットに変換し、先頭から最大48,000サンプルずつ切り出します。[6]

この分け方をPythonで確かめます。入力の数値は資料から取ったもので、上のリクエストで合成した音声の実測値ではありません。

```python
rate, samples = 48000, 91200
sizes = [min(48000, samples - pos) for pos in range(0, samples, 48000)]
print(samples / rate, sizes, [n * 2 for n in sizes])
```

結果は `1.9 [48000, 43200] [96000, 86400]` です。最初の96,000バイトだけを再生すると、末尾の0.9秒が抜けます。受信側では `seq` の順に音声をつなぎ、デコード後の合計バイト数が `end` の `samples` の2倍と一致するかを確認できます。

## 会話アプリで測る待ち時間

公式ベンチマークのRTFxは処理時間1秒あたりに何秒分の音声を作れたかを表します。[5] 計測スクリプトは起動から `ready` までを別に記録し、各文の送信直前から `end` までの時間を合計します。音声の総再生時間をこの合計で割った値が全体のRTFxです。最初の `chunk` が届いた時刻は記録しません。[7]

会話アプリなら、同じ返事を全文で送る場合と、最初の一文だけ先に送る場合で、送信から最初の `chunk` までを比べたいところです。後者なら残りの文の合成を待たずに再生を始められます。ただし、irodori-cpuは前の音声の続きを話す機能には対応していません。[1] 待ち時間と一緒に、一文目と二文目の間や声の調子が不自然に変わらないかも聴き比べると、どこで文を区切るかを決めやすくなります。

## 参考

- [1] [irodori-cpu v0.1.7](https://github.com/nyosegawa/irodori-cpu/tree/v0.1.7)
- [2] [配布バイナリの動作環境](https://github.com/nyosegawa/irodori-cpu/releases/tag/v0.1.7)
- [3] [workerのプロトコル](https://github.com/nyosegawa/irodori-cpu/blob/v0.1.7/docs/worker.md)
- [4] [音声合成のオプション](https://github.com/nyosegawa/irodori-cpu/blob/v0.1.7/docs/options.md)
- [5] [精度と速度の測り方](https://github.com/nyosegawa/irodori-cpu/blob/v0.1.7/docs/accuracy.md)
- [6] [workerの実装](https://github.com/nyosegawa/irodori-cpu/blob/v0.1.7/tools/serve.cpp)
- [7] [ベンチマークの計測処理](https://github.com/nyosegawa/irodori-cpu/blob/v0.1.7/bench/worker-bench.py)
