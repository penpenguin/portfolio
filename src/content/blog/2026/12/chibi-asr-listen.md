---
title: "chibi-asrの音声入力で最後の一文を取りこぼさないために"
description: "日本語音声認識モデルのchibi-asrに同じ音声を渡し、末尾に無音を足すと確定結果がpushとfinishのどちらに返るかを比べました。"
pubDate: 2026-12-27
heroImage: "/assets/blog/2026/12/chibi-asr-listen.webp"
tags: ["音声認識", "WebAssembly", "JavaScript"]
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

「今日はいい天気ですね一緒に散歩に行きませんか」。日本語音声認識モデルのchibi-asrに短い音声を渡すと、途中結果にはここまで出ました。ところが、録音中に確定した文だけを集めると、保存用の配列は空のままでした。

chibi-asrはブラウザ内で動き、音声をサーバーに送らずに漢字かな交じりの文とカタカナの読みを返します。[1] Webアプリに音声メモを追加するなら、録音中に見せる文字と、停止後に残す文字をどう扱い分ければよいでしょうか。

## 末尾に無音を足して比べる

開発元のデモにある合成音声をそのまま使った場合と、末尾に1秒の無音を加えた場合をChromeで比べました。[1][7]

実験には `chibi-runtime` 0.6.0と30.0 MBのint8モデルを使いました。[4][6]

16 kHzのモノラル音声を0.1秒ずつ `listener.push()` に渡すと、どちらも途中結果の `partial` が「今日」から「今日はいい天気」に変わり、4秒分を渡したところで冒頭の文になりました。この時点で、確定した発話が入る `utterances` はまだ空です。

- 元の音声では、最後の `push()` まで確定は0件。録音終了を伝える `finish()` で1件返りました。
- 無音を加えると、4.7秒分を渡したときの `push()` で1件が確定し、`finish()` では0件でした。

どちらの確定結果も「今日はいい天気ですね一緒に散歩に行きませんか？」です。途中結果にはなかった疑問符が付きました。ここでの秒数は渡した音声の長さで、処理にかかった時間ではありません。

## 表示中の文が変わる理由

chibi-asrは話している間、音声を短い区間ごとに文字に対応づけるCTCを使い、0.64秒ごとに途中結果を出します。発話が終わると音声全体をもう一度処理し、CTCとデコーダーが出した候補を採点し直して表示する文を選びます。[3]

元の音声で最後の `partial` を保存すると、疑問符は残りません。無音を加えた方では、発話が確定した時点で `partial` は空文字列に戻りました。

発話の区切りは音量で判定します。短い発話では既定で0.6秒の静かな区間が目安です。そこまで待たずに録音を止めても、`finish()` を呼ぶとランタイムが残りの音声を処理します。[5]

## 確定した発話を保存する

音声メモなら、録音中は `partial` が届くたびに途中表示の行を書き換えます。保存用の配列には `push()` と `finish()` がそれぞれ返す `utterances` の中身だけを順に追加します。[2] 次のコードは同じ比較をNode.jsで試す例です。

`npm install chibi-runtime@0.6.0` で準備します。配布ファイル `chibi-runtime/chibi-asr-int8.gguf` を `int8.gguf` として保存し、デモの `sample.wav` を次のように変換します。[4][7]

```sh
ffmpeg -i sample.wav -ac 1 -ar 16000 -f s16le sample.pcm
```

以下を `check.mjs` に保存して `node check.mjs` を実行します。`pad` は末尾に加える無音のサンプル数です。

```js
import { readFileSync } from "node:fs";
import { load } from "chibi-runtime/asr";

const rec = await load(readFileSync("int8.gguf"));
const pcm = readFileSync("sample.pcm");
const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);

for (const pad of [0, 16000]) {
  const listener = rec.listen();
  const audio = new Int16Array(samples.length + pad);
  audio.set(samples);
  const saved = [];
  for (let i = 0; i < audio.length; i += 1600) {
    const chunk = audio.subarray(i, i + 1600);
    const { utterances } = JSON.parse(listener.push(chunk));
    saved.push(...utterances);
  }
  console.log("push", saved.length);
  const rest = JSON.parse(listener.finish()).utterances;
  console.log("finish", rest.length);
  saved.push(...rest);
  console.log(saved.map((u) => u.text));
  listener.free();
}
rec.free();
```

Node.js 26.12.1でも `push 0` と `finish 1`、次に `push 1` と `finish 0` の順で出力され、どちらも同じ文が1件残りました。

無音を足したのは確定のタイミングを比べるためです。録音を止めるたびに1秒待つ必要はありません。ただし、話している途中で録音そのものが切れると、最後の文が出ないことがあります。[1] 音声メモの録音を止めるときはマイクから届いた最後のデータまで渡してから `finish()` を呼び、その結果を加えて保存します。

## 参考

1. [chibi-asrの開発者による解説とデモ](https://nyosegawa.com/posts/chibi-asr/)
2. [chibi-runtimeの使い方](https://github.com/simulacra-inc/chibi-runtime)
3. [chibi-asrのモデル構成と評価](https://github.com/simulacra-inc/chibi-asr)
4. [chibi-asrの配布ファイル](https://huggingface.co/simulacra-inc/chibi-asr)
5. [発話を区切る処理と録音終了時の処理](https://github.com/simulacra-inc/chibi-runtime/blob/5108208f8384fe90f5bcc4cec58a6d9a9b08fb5d/crates/asr/src/listen.rs)
6. [chibi-runtime 0.6.0](https://www.npmjs.com/package/chibi-runtime/v/0.6.0)
7. [デモのサンプル音声（WAV）](https://nyosegawa.com/img/chibi-asr/sample.wav)
