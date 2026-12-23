---
title: "chibi-ttsに「残りは1/4です」と読ませてみる"
description: "ブラウザで動く日本語音声合成モデルchibi-ttsで、分数の表記を変えて読みと波形を比較しました。chibi-yomiが返すカタカナから、読み間違いの原因を切り分けます。"
pubDate: 2026-12-23
heroImage: "/assets/blog/2026/12/chibi-tts-yomi.webp"
tags: ["音声合成", "WebAssembly", "JavaScript"]
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

画面に「残りは1/4です」と表示したとき、音声では「残りはよんぶんのいちです」と伝えたいところです。ところが、日本語音声合成モデルのchibi-ttsにこの一文を渡すと、音声データは返ってきても分数の読みは「よんぶんのいち」になりませんでした。

どこで読みが変わったのかは、音声を再生する前に分かります。

## 声を作る前に読みを決める

chibi-ttsはブラウザ上で動き、入力した文章をサーバーに送らずに24 kHzの音声を合成します。ブラウザ向けの音声モデルは3.1 MBですが、標準構成では初回に約10 MBのモデルをダウンロードします。[1][2]

読みとアクセントを決めるchibi-yomiが6.8 MBと、音声モデルより大きいのです。chibi-yomiは文字列からカタカナの読みを推定し、どこで声の高さが下がるか、どこで句を区切るかを決めます。[3][4]

chibi-ttsはそこから得た音素と高さの情報をもとに、音をどれだけ伸ばすか、声の高さや強さをどう変えるかを予測して波形を作ります。[2]

## 「1/4」と「4分の1」を比べる

開発元が苦手な表記の例に挙げているのが分数です。chibi-yomiはCTCという方式で、入力の文字順に沿って読みを出します。ところが「1/4」を日本語で読むには、後ろにある分母の4を先に言わなければなりません。[1]

そこで、残量を知らせる短い例文を作り、分数の表記だけを変えました。試すには、Webアプリのプロジェクトで `npm install chibi-runtime@0.4.0` を実行します。次のコードはnpmパッケージを解決できる環境を前提にしています。WebAssembly SIMDに対応したブラウザで、HTTPSかlocalhostからページを開いてください。[4][5]

```js
import { load } from "chibi-runtime/tts";

const speaker = await load("chibi-tts");
for (const text of ["残りは1/4です。", "残りは4分の1です。"]) {
  const { reading } = JSON.parse(speaker.reader.read(text));
  const { audio, sampleRate } = speaker.speak(text, { voice: "mio" });
  console.log(reading, sampleRate, audio.length);
}
```

`reader.read` で読みを調べ、`speak` には元の文を渡します。`speak` は内部で同じリーダーの `read_layer1` を呼び、音素列と高さの情報を受け取ります。確認用に取り出した `reading` をそのまま発音させているわけではありません。[6]

macOSのChromeで実行した結果です。左から順に、読み、サンプリング周波数（Hz）、波形のサンプル数です。

```text
ノコリワゴチブツノヨッカデス 24000 78080
ノコリワヨンブンノイチデス 24000 50176
```

どちらも波形はできています。「1/4」はカタカナの段階ですでに「ゴチブツノヨッカ」になっていて、「4分の1」と書いたときだけ「ヨンブンノイチ」になりました。今回はこの一文の読みと波形の生成までを確かめ、声の自然さは評価していません。

## 表示と読み上げで表記を分ける

残量を分子と分母で管理しているアプリなら、画面には「1/4」と表示し、読み上げ用には分母から「4分の1」と組み立てられます。画面全体からスラッシュを探して一律に置き換えると、日付の「1/4」まで分数に変わってしまいます。

定型の通知なら、期待する読みを例文と一緒に残しておくと、モデルを更新したときにも `reading` を比較できます。音声が空でないことだけを調べるテストでは、今回の誤読を見逃します。

## 参考

1. [Webアプリにすぐ組み込める小さな音声合成モデルを作りました！](https://nyosegawa.com/posts/chibi-tts-and-chibi-yomi/)
2. [chibi-ttsの音声合成の仕組み](https://github.com/simulacra-inc/chibi-tts)
3. [chibi-yomiの読みとアクセントの推定](https://github.com/simulacra-inc/chibi-yomi)
4. [chibi-runtimeのブラウザでの使い方](https://github.com/simulacra-inc/chibi-runtime)
5. [npm: chibi-runtime 0.4.0](https://www.npmjs.com/package/chibi-runtime/v/0.4.0)
6. [chibi-runtime 0.4.0のSpeakerの実装](https://github.com/simulacra-inc/chibi-runtime/blob/v0.4.0/js/tts.mjs)
