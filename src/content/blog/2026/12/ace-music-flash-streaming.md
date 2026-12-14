---
title: 'ACE Music V1 Flashで曲の完成を待たずにイントロを聴ける仕組み'
description: '30.72秒分を処理しても、曲が続くなら確定するのは冒頭の20.48秒分です。区間を決めるコードを動かし、開発チームの測定結果から試聴と一括生成の待ち時間を比べます。'
pubDate: 2026-12-14
heroImage: '/assets/blog/2026/12/ace-music-flash-streaming.webp'
tags: ['音楽生成', 'Python', 'MLX']
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

弦楽器とティンパニで始まり、そこへ歪んだギターが入る。こんな曲の出だしを何通りか聴き比べたいとき、毎回エンディングまで作り終えるのを待つのはもどかしい。

ACE Music V1 Flashは曲調の説明や歌詞から手元のPCで曲を作るモデルです。アプリは初回起動時にモデルをダウンロードします。準備が済めば、曲の続きを生成している間に冒頭を聴けます。[1][2]

## イントロを残して続きを作り直す

冒頭の曲調はバージョン0.1.2に付属する入力例 `065` の指定です。`Compose` の本のアイコンから `Examples` を開き、言語を日本語、スタイルを `Symphonic Metal` に絞り込みます。`Use` を押すと、曲の説明と歌詞が入ります。[3][7]

`Streaming` をオンにして `Generate` を押すと、画面には何秒先まで再生できるかが表示されます。ギターが入る前までは気に入ったけれど、その後の展開を変えたい。そんなときは生成を停止しても、そこまでの音は残ります。[3]

`Current song` で `Regenerate from a point` を開き、残したいイントロの終わりを `Cut point (s)` に秒単位で指定します。`Regenerate from the cut` を押すと、元の曲を残したまま、続きを作り直した曲がライブラリに加わります。[3]

## 次の区間と重ねる10.24秒

Flashの言語モデルはテンポや調を決め、メロディーやリズム、声などを表す音楽トークンを曲の1秒あたり25個ずつ出力します。拡散モデルのDiTがこれを音の特徴量に変換し、デコーダーがステレオ音声に戻します。[4]

公式の解説図では、最初の処理区間は768フレーム、曲の長さにして30.72秒です。これは再生までに30.72秒待つという意味でも、すぐに30.72秒分を再生できるという意味でもありません。[4][8]

そこで、曲が続く場合とちょうどここで終わる場合で、再生用に確定できる範囲を比べました。検証用に書いた次のコードでは、図と同じ長さの区間を扱うために `fixed_window=True` を明示しています。バージョン0.1.2の `acemusic/timeline.py` と同じディレクトリに `check.py` として保存すれば、`python check.py` で試せます。実行環境はPython 3.11.15とNumPy 2.4.3です。[8]

```python
from timeline import SAMPLE_RATE, Timeline

for closed in (False, True):
    track = Timeline(fixed_window=True)
    window = track.next_window(768, closed)
    assert window is not None
    print(closed, window.end, window.stable_pcm_end / SAMPLE_RATE)
```

```text
False 768 20.48
True 768 30.72
```

中央の列は処理区間の終点をフレーム数で、右の列は再生用に確定できる位置を秒数で示しています。曲が続く `False` では、末尾の256フレーム（10.24秒）を次の区間と重ねるため、確定するのは冒頭の20.48秒分です。実装を読むと、重なった部分では前の音を少しずつ弱めながら次の音を強めています。曲が終わる `True` なら、つなぎ目はないので最後まで確定できます。[8]

ここで実行したのは区間を決める処理だけです。実際に音を生成したり、つなぎ目を聴いて音質を評価したりはしていません。

## 試聴までの時間と完成までの時間

開発チームはM5 Max（48 GB）に4ビットの言語モデルを読み込み、MLXで10件の入力を1曲ずつ処理しました。先に楽譜を作る設定で、曲の長さはどちらの方式でも平均220秒です。[2][5]

ストリーミングでは最初の音が出るまで平均10.7秒、曲全体ができるまで平均55.4秒でした。一方、一括生成では途中で試聴できないものの、平均42.1秒で完成しています。[3][5]

イントロを聴いて次の案に移るなら、先に音が出るほうが便利です。完成した曲をまとめて聴くなら、`Streaming` をオフにしたほうが早く済むかもしれません。手元で比べるには `Performance profile` の `Customize test` で曲とモデルの精度をそろえ、生成方式だけを変えます。試聴を繰り返すなら最初に再生できるまでの時間を、全曲を仕上げたいなら完成までの時間を比べてみてください。[3][6]

## 参考

- [1] [ACE Music V1 Flash](https://github.com/ACE-Music/ACE-Music-V1-Flash)
- [2] [ACE Music V1 Flash モデルカード](https://huggingface.co/ACE-Music/ACE-Music-V1-Flash)
- [3] [アプリの操作と再生成](https://github.com/ACE-Music/ACE-Music-V1-Flash/blob/v0.1.2/docs/APP.md)
- [4] [音楽トークンから音声まで](https://github.com/ACE-Music/ACE-Music-V1-Flash/blob/v0.1.2/docs/HOW_IT_WORKS.md)
- [5] [開発チームの測定結果（Speed）](https://github.com/ACE-Music/ACE-Music-V1-Flash/blob/v0.1.2/docs/RESULTS.md)
- [6] [Performance profile の測定項目](https://github.com/ACE-Music/ACE-Music-V1-Flash/blob/v0.1.2/docs/PROFILE.md)
- [7] [同梱の入力例](https://github.com/ACE-Music/ACE-Music-V1-Flash/blob/v0.1.2/acemusic/data/examples.json)
- [8] [音声の処理区間を決める実装](https://github.com/ACE-Music/ACE-Music-V1-Flash/blob/v0.1.2/acemusic/timeline.py)
