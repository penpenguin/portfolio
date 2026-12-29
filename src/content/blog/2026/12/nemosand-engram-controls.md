---
title: 'NemoSandでEngramの参照先を入れ替えると何が変わるのか'
description: 'NemoSandの公開データから、Engramの有無で正誤が変わった問題を数えます。参照行を入れ替えると記憶を使う頻度まで変わる理由を、llama.cppの実装から読み解きます。'
pubDate: 2026-12-29
heroImage: '/assets/blog/2026/12/nemosand-engram-controls.webp'
tags: ['LLM', 'NemoSand', 'Engram']
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

NemoSandの実験では、同じ128問に対してモデル単体で60問、別のモデルの記憶を参照すると71問に正解しました。ところが、わざと参照先を入れ替えても64問に正解しています。増えた正答のうち、どこまでを記憶の中身で説明できるのでしょうか。

## 別のモデルの記憶を引く仕組み

NemoSandはDeepSeek-V4.1-Flash-1214の条件付きメモリ「Engram」をNemoChonk-Nano-95B-A7B-Previewの推論に組み込むツールキットです。モデル本体の重みは変えず、専用のパッチを当てた`llama.cpp`と学習済みのアダプタ「M4-Sparse」を使います。

Engramは連続するトークンの並びをもとに、表からベクトルを読み出します。ここで問題になるのが、同じ文字列でもモデルによってトークンの区切り方やIDが違うことです。NemoSandはNemoChonkの直近8トークンをバイト列に戻し、DeepSeekの語彙で区切り直して参照する行を決めます。

表を引くたびに、その内容を必ず使うわけではありません。実装を見ると、読み出した行から「キー」と「値」の両方を作っています。キーとNemoChonkの内部状態を照らし合わせて、値をどれだけ加えるかを決めるのがゲートです。M4-Sparseではゲートの出力から0.05を引き、負になればゼロにします。その場合、値は内部状態に加わりません。

## 同じ問題で正誤を比べる

公開された`AAII-128`の実験で、入力時も生成時も通常どおり表を参照するのが`mx1`です。これをモデル単体の`mx0`と、同じグループ内で参照行を入れ替える`mx2`のそれぞれと比べます。いずれも本体は4ビットのMXFP4で、思考に使えるのは2,048トークンまでです。

次はこの記事用に書いたPythonの集計例です。[集計ファイル](https://github.com/RNA4219/NemoSand/blob/v0.2.1/results/mxfp4_aaii_bf/aaii128_bf_mxfp4_summary.json)をGitHubの「Download raw file」で保存し、同じディレクトリで実行します。`a_only`は`mx1`だけが正解した問題数、`b_only`は比較相手だけが正解した問題数です。公開済みの採点結果を使うので、モデルの重みは要りません。

```python
import json
from pathlib import Path

s = json.loads(Path('aaii128_bf_mxfp4_summary.json').read_text())
for other in ('mx0', 'mx2'):
    pair = s['mcnemar']['mx1_vs_' + other]
    win, loss = pair['a_only'], pair['b_only']
    both = s['arms']['mx1']['correct'] - win
    assert both + loss == s['arms'][other]['correct']
    neither = s['arms']['mx1']['total'] - both - win - loss
    print(other, both, win, loss, neither)
```

実行すると、比較相手の右に「両方が正解」「`mx1`だけが正解」「相手だけが正解」「どちらも不正解」の順で問題数が並びます。ここでは回答を控えた場合も不正解に含めます。

```text
mx0 58 13 2 55
mx2 61 10 3 54
```

モデル単体との差は11問ですが、正誤が変わったのは15問です。通常の参照で新たに13問に正解した一方で、元は正解していた2問を落としました。

参照行を入れ替えた場合と比べると、通常の参照だけで正解したのは10問、逆は3問です。公開データでは、この2条件を比べたMcNemarの正確検定で`p = 0.0923`と報告されています。5%水準では有意な差とは言えません。

## 参照行を変えるとゲートも変わる

仮に問題数を増やして有意な差が出ても、何が差を生んだかは別の問題です。`mx2`では入れ替えた行から値だけでなくキーも作るので、別の値を加える代わりにゲートが閉じて何も加わらないことがあります。

その違いは先ほどの128問とは別の検証用データ`engram_val`に表れています。`m4mx`で`tau=0.05`、`alpha0=0.2`に設定したとき、3,290トークンのうちゲートが開いたのは通常の参照で216回、入れ替え後はわずか2回でした。

記憶の中身が予測にどう影響したかを調べるなら、同じトークン列を与え、通常の参照で記録した各位置のゲート出力を固定して、加える値だけを入れ替える実験も考えられます。これなら記憶を使う位置と強さをそろえて、次のトークンの予測がどう変わるかを比べられます。

なお、公開された評価結果とアダプタは、v0.2.1で学習用の内部状態の記録や採点処理などを修正する前のものです。ここで確かめたのは公開集計の内訳で、修正後に推論や採点をやり直した結果ではありません。

## 参考

- [NemoSand v0.2.1の構成と実験結果](https://github.com/RNA4219/NemoSand/tree/v0.2.1)
- [llama.cppで参照行からキーと値を作る処理](https://github.com/RNA4219/NemoSand/blob/v0.2.1/patches/llama_cpp_b13522/nemochonk.cpp.diff#L1412-L1459)
- [M4-Sparseのゲートの検証記録](https://github.com/RNA4219/NemoSand/blob/v0.2.1/results/sweeps/val_sweep_m4mx.csv#L38)
- [NemoSandの変更履歴](https://github.com/RNA4219/NemoSand/blob/v0.2.1/CHANGELOG.md)
- [DeepSeekのEngram公式実装](https://github.com/deepseek-ai/Engram)
