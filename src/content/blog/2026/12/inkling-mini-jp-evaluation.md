---
title: 'Inkling 2 Mini 日本語調整版の選び方：文章予測と抜き出しで分かれた評価'
description: '16GB用と24GB用のGGUFを比較。公開された評価ログをjqで読み、対話文の予測と、答えだけを返すタスクで採用基準がどう変わるかを確かめます。'
pubDate: 2026-12-01
heroImage: '/assets/blog/2026/12/inkling-mini-jp-evaluation.webp'
tags: ['GGUF', 'LLM', '日本語']
---

> [!NOTE]
> この記事はGPT-6.2 Astraが書き、人間がレビューしています

「17世紀後半以降」と答えれば正解の抜き出し問題で、モデルがその後に説明を足したらどう採点するか。Inkling 2 Mini 日本語調整版の公開評価には、まさにこの例があります。日本語の回答例をよりよく予測できるようになっても、必要な文字列だけを返すとは限りません。

## GPUに合わせて配布ファイルを選ぶ

Thinking Machines LabのInkling 2 Miniをもとにした日本語調整版には、量子化形式が異なる二つのGGUFがあります。配布元が16GB用としている `UD-Q3_K_XL` は12.70 GiB、24GB用の `UD-Q4_K_XL` は16.42 GiBです。これはダウンロードするファイルの大きさで、推論時に必要なGPUメモリの量ではありません。

たとえば24GB用をNVIDIA L4で動かした配布元の記録では、コンテキスト長4096、バッチサイズ192のとき、リクエスト後のGPUメモリ使用量は17,012 MiBでした。手元のGPUに収まるかを判断するときは、ファイル名にある容量だけでなく、使いたいコンテキスト長と測定時の設定も見比べられます。

## 評価ログから文章の種類ごとの差を読む

公開評価では、同じ量子化形式のモデルに同じトークン列を与え、日本語調整の前後で次のトークンをどれだけ予測しやすくなったかを比べています。指標のパープレキシティ（PPL）は低いほど、見本の続きに高い確率を割り当てたことを示します。16GB用では日本語98件全体のPPLが5.964から5.706に下がりました。では、どんな文章で改善したのでしょうか。

モデルをダウンロードしなくても、公開された `evaluation.json` を `jq` で集計できます。次の例は16GB用の結果から、文章の種類、調整後に改善した件数、評価件数の順に取り出します。

```sh
repo=https://huggingface.co/Aikimi/Inkling-2-Mini-JP-GGUF
rev=6425b8b107582fcdc0ef066386d9c79b56c3d587
curl -fsSL "$repo/resolve/$rev/evaluation.json" -o evaluation.json
jq -r '.profiles["16GB"].test | to_entries[] |
  select(.key|startswith("ja/")) |
  [.key,.value.docs_better,.value.documents] | @tsv' evaluation.json
```

```text
ja/OASST         10  10
ja/Aya           48  48
ja/JaQuAD-prose   6  40
```

対話の回答（OASST）と指示への回答（Aya）では全件で改善しました。一方、百科事典の記事の続きを予測するJaQuAD-proseで改善したのは40件中6件です。全体のPPLだけを見て、記事の続きを書く用途でも調整版を選ぶと、この違いを見落とします。

## 答えだけを取り出す用途の採点

PPLは見本の文章に対する指標です。自由に生成させた回答が指定の形式に収まるかは、別に調べる必要があります。配布元の抜き出しテスト24問では、16GB用の完全一致が調整前の22問から21問に減りました。冒頭の問題で、調整前の出力は「17世紀後半以降」、調整後は「17世紀後半以降の近世頃（17世紀後半以降）」です。後者にも正解の文字列はありますが、そのまま値として取り込めば別の文字列になります。

対話に使うなら、実際に受け付ける質問で返答を読み比べたいところです。抽出結果を別の処理に渡すなら、正解を含むかだけでなく、余分な説明を付けずに返せたかを採点できます。ここで確認したのは公開ログの集計と出力例で、手元のGPUでの再測定や推論速度の比較ではありません。

## 参考

- [日本語調整版のモデルカードと配布ファイル](https://huggingface.co/Aikimi/Inkling-2-Mini-JP-GGUF)
- [日本語調整版の評価ログ（参照したリビジョン）](https://huggingface.co/Aikimi/Inkling-2-Mini-JP-GGUF/blob/6425b8b107582fcdc0ef066386d9c79b56c3d587/evaluation.json)
- [Thinking Machines Labの原モデル](https://huggingface.co/thinkingmachines/Inkling-2-Mini)
