---
title: '検索APIをLeanで検証する。ページをまたぐ重複は見つかるか'
description: 'エムスリーの検索APIを例に、Leanで証明したこととHypothesisで試したことをたどります。各ページが合格しても同じ商品が再登場する理由を、Pythonで確かめます。'
pubDate: 2026-12-13
heroImage: '/assets/blog/2026/12/lean-search-api-oracle.webp'
tags: ['Lean', 'Hypothesis', 'テスト']
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

検索結果の1ページ目に商品AとBが並び、次のページにまたAが出てきた。各ページで「同じIDを二度返さない」と確かめていても、この重複は見つかりません。

エムスリーの「LeanでAPIを検証する仕組み」では、検索順位を一つに決めずに、APIが返してよい結果を判定しています。[1] 冒頭はその判定の範囲を考えるために作った例で、実際の障害ではありません。

## 商品を隠しても件数に残る

原記事の例では「ホテル」に一致する商品が3件あります。うち1件は非表示、もう1件は掲載期間が終わっているので、表示できるのは `item-001` だけです。[1]

```json
{ "item_ids": ["item-001"], "num_found": 3 }
```

この応答はIDだけを見れば正解です。ところが総件数の `num_found` から、ほかにも商品があると分かります。原記事の判定では `num_found` だけが不合格になり、期待値は `1` です。[1]

## 判定関数と仕様の一致をLeanで証明する

仕様では、表示できてキーワードにも一致する商品を並べ替え、先頭から `start` 件を飛ばして最大 `rows` 件を返します。総件数はページを切り出す前に数えます。[1]

実際の応答を一度見ても、全商品をどんな順に並べたかは分かりません。そこで判定関数 `checkSpec` が調べるのは、**商品を増減させずに並べ替えたとき、そのページができるか**です。[1]

`checkSpec` は返されたIDに重複がないか、どれも表示できる検索結果に含まれるかを調べます。さらに、指定位置から取得できる件数とIDの数が合っていて、総件数も正しければ合格です。[1]

この検査で条件に漏れはないでしょうか。原記事の定理 `checkSpec_iff` は、マスターデータのIDが一意なら、合格した応答を再現できる並べ方が少なくとも一つ存在すると述べています。逆に、仕様どおりの並べ方で作れる応答なら必ず合格します。Leanで証明したのはこの両方向の関係で、検索APIの実装がどんな入力でも正しく動くことではありません。[1]

## Hypothesisで入力を作ってAPIを試す

実装を試すのはプロパティベーステスト（PBT）です。PythonのライブラリHypothesisが指定した条件に従って商品データと検索クエリを生成します。[1][2] テストではバッチで商品データをElasticsearchに登録し、検索APIをHTTPで呼び出します。判定用には同じ商品データをバッチに通さずに変換し、登録処理の誤りを判定側でも繰り返さないようにしています。[1]

合否を決めるのは、LeanのビルドツールLakeで判定関数を組み込んだ実行ファイル `search-check` です。[1][3] リクエスト、判定用データ、キーワードに一致したIDの一覧、実際の応答を1組ずつJSON Linesで渡します。ただし、一致したIDの一覧はElasticsearchに別途問い合わせた結果をそのまま使うので、バッチが検索用の文字列を誤って登録しても、この判定では見つけられません。[1]

## 2ページに共通する並べ方を探す

冒頭の例に戻ります。表示できるヒットはA、B、Cの3件で、検索中に変化せず、どちらの応答も総件数は3とします。1ページに2件ずつ表示するとき、最初が `AB` なら並び順は `ABC` です。ところが2ページ目だけを見ると、`BCA` の末尾にある `A` も正解です。

次の `pages.py` は順序の判定だけを取り出した説明用のコードです。原記事のLeanコードは使わず、Pythonの `permutations` で全順列を試します。[4] 引数には2ページ目のIDを指定します。

```python
from itertools import permutations
import sys

orders = list(permutations('ABC'))
first, second = 'AB', sys.argv[1]

for start, ids in [(0, first), (2, second)]:
    possible = any(''.join(p[start:start+2]) == ids for p in orders)
    print(start, ids, possible)
    assert possible

same_order = any(''.join(p) == first + second for p in orders)
print('same order:', same_order)
assert same_order, (first, second)
```

Python 3.9.6で `python3 pages.py A` を実行すると、各ページの判定は両方とも `True` でした。ところが `same order: False` と出て、最後の `assert` が失敗します。`ABA` にはAが二度出て、Cがありません。`python3 pages.py C` に変えると `same order: True` になり、正常に終了しました。

原記事で守りたいのは、表示できない商品をIDにも件数にも含めないことです。[1] 「最後までページをめくれば、該当する公開商品が一度ずつ現れる」という要件もあるなら、複数の応答をまとめて検査する必要があります。検索条件と対象データ、判定時刻を固定し、全ページのIDをつなぎます。それが表示できる検索結果全体の並べ替えになっているかを調べれば、順位を決め打ちせずに冒頭の重複を検出できます。

## 参考

- [1] [エムスリーテックブログ「LeanでAPIを検証する仕組み」](https://www.m3tech.blog/entry/lean-api-verification)
- [2] [Hypothesis Quickstart](https://hypothesis.readthedocs.io/en/latest/quickstart.html)
- [3] [The Lean Language Reference: Lake](https://lean-lang.org/doc/reference/latest/Build-Tools-and-Distribution/Lake/)
- [4] [Python ドキュメント: itertools.permutations](https://docs.python.org/3/library/itertools.html#itertools.permutations)
