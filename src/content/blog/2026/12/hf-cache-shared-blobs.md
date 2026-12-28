---
title: '10MBのリビジョンなのに削除見込みは1MB？ hf cacheの容量の読み方'
description: 'Hugging Face Hubのキャッシュを一時ディレクトリに再現し、hf cache lsのサイズとpruneの削除見込み量を比べます。途中で止まったダウンロードを加えると、見積もりはどう変わるでしょうか。'
pubDate: 2026-12-28
heroImage: '/assets/blog/2026/12/hf-cache-shared-blobs.webp'
tags: ['Hugging Face', 'CLI', 'ローカルAI']
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

ローカルモデルの古いリビジョンを整理するとき、`hf cache ls --revisions` のサイズを足しても、空けられる容量は分かりません。試しに10MBずつのリビジョンを2つ用意すると、一覧の合計は11MB。片方を削除する場合の見積もりはわずか1MBでした。

手元のHugging Face Hubのキャッシュで見比べるには、次の2行を実行します。`--dry-run` を付けると、ファイルを削除せずに対象と見込み量を確認できます。[1][2]

```bash
hf cache ls --revisions
hf cache prune --dry-run
```

## 2つのリビジョンで同じ重みを使う例

Hubのキャッシュには `snapshots` の下にリビジョンごとのディレクトリがあります。シンボリックリンクを使う環境では、別々のディレクトリにある `model.bin` がどちらも `blobs` 内の同じファイルを指すことがあります。[1]

この構造を一時ディレクトリに作り、Apple Container上のLinuxでPython 3.12.16と `huggingface_hub` 2.8.0を使って試しました。実際のモデルはダウンロードせず、重みの代わりに9MBのファイルを1つ、リビジョンごとに内容が異なる追加ファイルを各1MB用意します。

次のコードは `hf` コマンドとシンボリックリンクを使える環境で実行できます。`blobs` 内のファイルにはハッシュの代わりに短い名前を付けました。`--cache-dir` で一時ディレクトリを指定するので、普段のキャッシュには触れません。

```python
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

with TemporaryDirectory() as cache:
    repo = Path(cache) / 'models--demo--tiny'
    blobs = repo / 'blobs'
    blobs.mkdir(parents=True)
    (repo / 'refs').mkdir()
    (repo / 'refs/main').write_text('b' * 40)
    (blobs / 'weights').write_bytes(b'w' * 9_000_000)
    for key in ('a', 'b'):
        snap = repo / 'snapshots' / (key * 40)
        snap.mkdir(parents=True)
        (blobs / key).write_bytes(key.encode() * 1_000_000)
        (snap / 'model.bin').symlink_to('../../blobs/weights')
        (snap / 'extra.bin').symlink_to('../../blobs/' + key)

    def inspect(*args):
        run(['hf', 'cache', *args, '--cache-dir', cache], check=True)

    inspect('ls', '--revisions')
    inspect('prune', '--dry-run')
    (blobs / 'part.incomplete').write_bytes(b'x' * 2_000_000)
    inspect('prune', '--dry-run')
    assert (blobs / 'part.incomplete').exists()
    assert (repo / 'snapshots' / ('a' * 40) / 'extra.bin').exists()
```

## 削除候補のサイズと合計の違い

`ls` の `SIZE` はどちらも `10.0M` でした。一方、末尾の集計では共有する9MBを一度しか数えません。そこに各リビジョン専用の1MBずつを足すと、次の表示と一致します。

```text
Found 1 repo(s) for a total of 2 revision(s) and 11.0M on disk.
```

`refs/main` にはローカルで把握している `main` のコミットIDが入ります。[1] この例では `b` を並べたIDです。`prune` は `refs` 内のどの名前からも参照されていないリビジョンを `detached` として削除候補にします。[2] 最初の実行では次のように `a` の方が候補になりました。

```text
About to delete 1 unreferenced revision(s) (1.0M total).
  - model/demo/tiny:
      aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa [(detached)] 10.0M
```

同じ出力に `10.0M` と `1.0M` が並んでいます。前者は `a` から読めるファイルの合計です。削除量を見積もるときは、残す `b` からも参照している `weights` を除きます。[3] そのため、`total` に入るのは `a` 専用の1MBだけです。

## ダウンロードが途中で止まった場合

2回目は中断したダウンロードに見立てて、2MBの `part.incomplete` を加えました。リビジョンは変えていませんが、見込み量は `3.0M` に増えました。

```text
About to delete 1 unreferenced revision(s) and 1 incomplete download(s) (3.0M total).
```

このバージョンの `prune` はリビジョンに属さない `.incomplete` ファイルや、どのリポジトリも使っていない共有ファイルも対象にします。[1][2] ここで比べたのはCLIの見積もりで、削除後にSSDの空き容量を測った結果ではありません。

整理する前に、`detached` と表示されたコミットを推論スクリプトの `revision` に指定していないかも確認してください。`prune` が調べるのはキャッシュ内の参照です。[2] オフラインで同じモデルを使い続けたいなら、必要なコミットが候補に含まれているうちは一括削除を見送る方が安全です。

## 参考

- [1] [Hugging Face Hubのキャッシュガイド](https://github.com/huggingface/huggingface_hub/blob/v2.8.0/docs/source/en/guides/manage-cache.md)
- [2] [hf cacheのCLI実装](https://github.com/huggingface/huggingface_hub/blob/v2.8.0/src/huggingface_hub/cli/cache.py)
- [3] [削除対象と見込み量を求める処理](https://github.com/huggingface/huggingface_hub/blob/v2.8.0/src/huggingface_hub/utils/_cache_manager.py)
