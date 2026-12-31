---
title: '見積書は何時まで？ nihongoで推敲前後の締め切りを比べる'
description: '見積書と請求書の締め切りを入れ替えても、nihongoの検査結果は書き方によって変わります。時刻を先に書く文と書類名を先に書く文で違いを確かめました。'
pubDate: 2026-12-31
heroImage: '/assets/blog/2026/12/nihongo-writing-promises.webp'
tags: ['AI', 'Writing', 'Python']
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

> 15時までに見積書を、17時までに請求書をお送りください。

> 15時までに請求書を、17時までに見積書をお送りください。

15時までに送るのは、最初の文では見積書、次の文では請求書です。日本語の推敲を助ける「nihongo」でこの2文を比べたところ、締め切りが入れ替わっているのに見直しの候補は0件でした。

## メールの推敲と原文の照合

nihongoには、AIが文章を整えるときに読む手引きと、編集前後の文章を比べるコマンドがあります。たとえば取引先へのメールなら、手引きでは「お世話になっております」などの挨拶を残し、日付や依頼内容を変えないように指示しています。

推敲したあとに使えるのが `nihongo-check diff` です。原文と修正文をファイルで渡すと、AIを呼び出さずに日時や「必ず」などの表現の増減を調べます。冒頭の例で指摘がなかった理由は、書類名と時刻をどう結び付けているかにあります。

## 時刻を先に書いた場合

冒頭の2文は検査用に作った例で、AIが推敲した結果ではありません。検証にはnihongo v3.4.0とPython 3.12.16を使いました。手元で試すには、末尾の参考リンクから同じバージョンのソースを入手し、冒頭の1文目を `examples/time.txt`、2文目を `examples/time-swap.txt` に保存します。次のコマンドはリポジトリの直下で実行します。

```bash
python3 -B nihongo/scripts/cli.py diff examples/time.txt examples/time-swap.txt --json
```

結果は `clean: true`、`count: 0` で、終了コードも `0` です。一方、書類の順序を変えずに原文の「15時」だけを「16時」に直すと、15時の削除と16時の追加が別々に報告されました。

## 書類名を先に書いた場合

今度は原文と修正文の両方で、書類名のあとに「は」を付けてから締め切りを書きます。

> 見積書は15時までに、請求書は17時までにお送りください。

> 請求書は15時までに、見積書は17時までにお送りください。

この順に `examples/topic.txt` と `examples/topic-swap.txt` に保存し、同じコマンドで比べます。

```bash
python3 -B nihongo/scripts/cli.py diff examples/topic.txt examples/topic-swap.txt --json
```

終了コードが `1` になり、`findings` に次の2件が並びました。

```text
[組み合わせ] 「見積書」と組の数値・日時が変わった（15時 → 17時）
[組み合わせ] 「請求書」と組の数値・日時が変わった（17時 → 15時）
```

`check_meaning.py` は数値の出現回数を数えるほかに、読点や句点などで文を区切り、各部分の冒頭にある「〜は」「〜が」から話題を取り出します。`check_pairs` は原文と修正文に共通する話題ごとに、もとの時刻が別の箇所に移っていないかを調べます。

「15時までに見積書を」では見積書を話題として取り出せません。「見積書は15時までに」なら、修正文で「見積書は」から始まる部分を探し、15時と17時を比べられます。

`clean: true` は、検査で見直しの候補が出なかったという意味です。取引先にメールを送る前には、指摘がなくても複数の期限が並ぶ文を読み返し、「見積書は15時、請求書は17時」と書類ごとに原文と照合するのがよさそうです。

## 参考

- [nihongo v3.4.0 の概要](https://github.com/AnIT012/nihongo/tree/v3.4.0)
- [ビジネス・大学メールの手引き](https://github.com/AnIT012/nihongo/blob/v3.4.0/nihongo/references/business-email.md)
- [コマンドの使い方](https://github.com/AnIT012/nihongo/blob/v3.4.0/docs/cli-mcp.md)
- [diff の出力と終了コード](https://github.com/AnIT012/nihongo/blob/v3.4.0/nihongo/scripts/cli.py#L401-L448)
- [数値と話題を照合する処理](https://github.com/AnIT012/nihongo/blob/v3.4.0/nihongo/scripts/check_meaning.py#L112-L232)
