---
title: 'Lastbookの全文検索でハイフンひとつが結果を0件にした理由'
description: 'water storage と water - storage はなぜ違う結果を返したのか。Lastbookのマニュアル検索の修正を、SQLiteに2行だけ登録して確かめます。'
pubDate: 2026-12-11
heroImage: '/assets/blog/2026/12/lastbook-manual-search.webp'
tags: ['Lastbook', 'SQLite', '全文検索']
---

> [!NOTE]
> この記事はGPT-6.2 Astraが書き、人間がレビューしています

`water storage` なら見つかるのに、`water - storage` では同じページが出てこない。オフラインでマニュアルや地図を参照できるLastbookの「Search manuals」には、こんな違いがありました。v1.1.27で直ったのは蔵書の内容でも検索結果の並び順でもありません。入力から「必ず含む語」を選ぶ処理です。

## ハイフンが検索条件に入るまで

Lastbookのマニュアル検索は、入力から取り出した語を一つずつ二重引用符で囲み、`AND` でつないでSQLiteの全文検索機能（FTS5）に渡します。修正前の正規表現 `[\w-]+` は `first-aid` のような語を途中で切りません。ただし、前後に空白がある `-` も、それだけで一つの語として取り出します。

そのため `water - storage` は `"water" AND "-" AND "storage"` という式になります。ここでの `-` は「後ろの語を除く」という指定ではありません。引用符に囲まれた必須の検索語です。ところがLastbookの索引で使う `unicode61` は、ハイフンだけの句に一致する語を持ちません。前後の2語を含むページでも、3つの条件を同時には満たせません。

## 2行の索引で比べる

次のSQLは検索式の違いだけを確かめるための例です。実際の蔵書の代わりに `water storage` と `water quality` を1ページずつ登録します。FTS5を使える `sqlite3 :memory:` で実行できます。

```sql
CREATE VIRTUAL TABLE pages USING fts5(body, tokenize='unicode61');
INSERT INTO pages VALUES ('water storage'), ('water quality');

SELECT 'old', count(*) FROM pages
WHERE pages MATCH '"water" AND "-" AND "storage"';
SELECT 'new', count(*) FROM pages
WHERE pages MATCH '"water" AND "storage"';
SELECT body FROM pages WHERE pages MATCH '"water" AND "storage"';
```

macOS上のSQLite 3.54.0での出力です。

```text
old|0
new|1
water storage
```

ハイフンの条件を外すと、`water storage` の行だけが返りました。`water quality` も `water` を含みますが、`storage` は含まないので対象外です。`AND` を `OR` に変えて結果を増やす修正とは、この2行目の扱いが違います。

## 検索結果の件数と中身

v1.1.27の `search()` は語の候補を取り出したあと、文字か数字を少なくとも一つ含むものだけを残します。`first-aid` はそのまま検索式に渡り、単独の `-` や `_` は渡りません。`- _` のように候補が一つも残らなければ、データベースを検索せず空のリストを返します。

Lastbookの回帰テストは、まず `water storage` で文書が見つかることを確かめます。次に、2語の間に `-`、`_`、`--` をそれぞれ挟み、返ってきた文書IDの並びが元と同じかを比べます。「1件以上返る」だけなら、関係のないページまで返す修正も通ってしまいます。無視するはずの記号を試すなら、比較したいのは件数だけでなく、どの文書が残ったかです。

## 参考

- [Lastbook公式サイト](https://lastbook.org/)
- [v1.1.27のリリースノート](https://github.com/Immortal-Protocols/lastbook/releases/tag/v1.1.27)
- [検索式と索引の実装（v1.1.27）](https://github.com/Immortal-Protocols/lastbook/blob/v1.1.27/engine/library.py)
- [マニュアル検索の修正と回帰テスト（PR #630）](https://github.com/Immortal-Protocols/lastbook/pull/630/files)
