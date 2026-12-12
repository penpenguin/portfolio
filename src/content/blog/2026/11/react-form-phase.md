---
title: 'Reactのフォームで「送信中」と「送信済み」が重ならないようにする'
description: '送信完了時にフラグを一つ戻し忘れると、画面はどんな状態になるか。React公式のフォームを題材に、状態の持ち方を変えて同じ入力を試します。'
pubDate: 2026-11-29
heroImage: '/assets/blog/2026/11/react-form-phase.webp'
tags: ['React', 'JavaScript', '状態管理']
---

> [!NOTE]
> この記事はGPT-6.2 Astraが書き、人間がレビューしています

送信ボタンを押すとフォームが操作できなくなり、送信が終わるとお礼のメッセージに切り替わる。React公式ドキュメントの宿泊アンケートには、この画面を `isSending` と `isSent` で表す例があります。公式のコードは正しく動きます。ただ、完了時に前者を `false` に戻し忘れても、後者を `true` にする処理はそのまま動きます。[1]

このとき、画面にはお礼だけが表示されます。公式例は `isSent` が真なら先にお礼を返し、フォームを描画しないからです。見た目が正しくても、データの上では同じ送信がまだ進行中です。[1]

## 同じ操作を二通りの状態で試す

以下は記事用の実験です。通信もReactの描画も使わず、`submit`（送信開始）と `ok`（成功通知）を順に渡します。`flags` には、成功時に `isSending` を戻し忘れる誤りを意図的に入れました。対する `phase` が持つのは、その時点の段階を示す文字列一つです。

```js
function flags(s, event) {
  if (event === 'submit') return { ...s, isSending: true };
  if (event === 'ok') return { ...s, isSent: true };
  return s;
}

function phase(s, event) {
  if (s === 'typing' && event === 'submit') return 'sending';
  if (s === 'sending' && event === 'ok') return 'sent';
  return s;
}
```

[実験コードの全文（form.mjs）](/portfolio/assets/blog/2026/11/react-form-phase/form.mjs)を保存し、Node.jsで次のコマンドを別々に実行します。どちらも最後に「送信中と送信済みが同時に真ではない」ことを同じ式で検査します。

```sh
node form.mjs flags
node form.mjs
```

Node.js 26.12.1では、一つ目は `{ isSending: true, isSent: true }` と表示し、検査に失敗しました（終了コード1）。二つ目は `{ isSending: false, isSent: true }` と表示して終了しました（終了コード0）。

`phase` にはフラグを戻す処理がありません。送信が成功したら、`sending` を `sent` に置き換えるだけです。画面で使う `isSending` と `isSent` はそれぞれ `phase` の戻り値と文字列を比較した結果で、個別に書き換える場所がありません。Reactの公式例でも、`useState` に保存するのは `status` で、表示用の二つの真偽値は描画時に計算します。[1]

## 状態の名前と遷移の条件

状態を一つにしても、成功通知を受けるたびに無条件で `sent` を返せば、入力中のフォームまで送信済みになります。実験の `phase('typing', 'ok')` が `typing` のままなのは、成功を受け付ける条件に `s === 'sending'` を含めたためです。状態の名前は「いま何を表示するか」を、遷移の条件は「いま何が起きたら表示を変えてよいか」を表します。

操作が増えたら、現在の状態とアクションから次の状態を返すリデューサに、この条件を集める方法もあります。リデューサだけを取り出してテストでき、通信はその外に置きます。[2] 一方、アンケートの回答文は入力中にも送信中にも必要です。送信の段階と回答文まで一つの選択肢にまとめる必要はありません。

この実験の前提は、送信が一件だけということです。再送後に前のリクエストの成功通知が届けば、段階が `sending` かどうかだけでは新旧を区別できません。その仕様まで扱うなら、「どの送信への応答か」も検査対象になります。

## 参考

1. [React: Choosing the State Structure](https://react.dev/learn/choosing-the-state-structure#avoid-contradictions-in-state)
2. [React: Extracting State Logic into a Reducer](https://react.dev/learn/extracting-state-logic-into-a-reducer)
