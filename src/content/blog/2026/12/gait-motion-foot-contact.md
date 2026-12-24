---
title: "Gait Motionの小走りで両足が浮くのはいつか"
description: "歩きの再生を速めても、小走りの滞空は生まれません。Gait Motionが出力する左右の足の高さから、接地と滞空の切り替わりを追います。"
pubDate: 2026-12-24
heroImage: "/assets/blog/2026/12/gait-motion-foot-contact.webp"
tags: ["Python", "Blender", "3DCG"]
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

歩きのアニメーションで右足が床に着く瞬間、左足はまだ床に残っています。この動きを早送りしても、足を入れ替える順番は変わりません。では、小走りで両足が浮く時間をどう作ればいいのでしょうか。

[Gait Motion](https://github.com/na-bey/gait-motion) は27関節の骨格で歩きと小走りを作るPythonの教材です。Blenderで再生できる骨格の動き（BVH）と、同じコマの膝の角度や足の高さ（CSV）を一緒に出力します。キャラクターに動きを移したとき、足が浮いて見えるコマで元の骨格も浮いていたかを調べられます。

## 左右の足の高さを読む

Gait Motion 0.1.0を展開したフォルダで次のコマンドを実行します。Python 3.10以降の標準ライブラリだけで動きます。出力先の `example` がすでにあれば、別の名前を指定してください。

```sh
python3 -B generate.py --out example
```

`walk` は歩き、`run` は小走り、`mix` は歩きから小走りに移って歩きに戻る動きです。まずは `walk.csv` と `run.csv` を比べます。`frame0` は0から始まるコマ番号です。

足の高さは足首の高さとは違います。Gait Motionはかかと、前足部、指先のうち最も低い点と床との距離を左右別々に記録します。かかとが上がっても、指先が床に残っていればその足の値は0です。

次は両足が浮いたコマを抜き出すために書いた集計例です。先ほどと同じフォルダで実行します。出力先を変えた場合はコード内の `example` も同じ名前に変えてください。

付属テストにならって、床との距離が0.001cm未満なら接地とみなします。左右のうち低い方でもこの値以上なら、どちらも床に着いていません。

```python
import csv

for name in ('walk', 'run'):
    with open(f'example/{name}.csv', newline='') as f:
        air = []
        for row in csv.DictReader(f):
            left = float(row['left_lowest_cm'])
            right = float(row['right_lowest_cm'])
            if min(left, right) >= 0.001:
                air.append(int(row['frame0']))
        print(name, air)
```

macOSのPython 3.14.9で生成したCSVを集計すると、次の結果になりました。

```text
walk []
run [8, 9, 18, 19]
```

## 足を離す時点と次の着地

`generate.py` の `pose` は左足が着いてから次に左足が着くまでを1周期とし、右脚の動きを半周期ずらします。片足が床を離れ始める時点を決めるのが `stance` です。1周期を1とすると、歩きでは0.59375、小走りでは0.35で、この値を過ぎると足が浮き始めます。

歩きは1周期が32コマです。右足が着くのは16番で、左足は19番（32 × 0.59375）まで床に残ります。16〜19番は両足が床に着いていました。

小走りは1周期が20コマです。左足が床に着いているのは7番（20 × 0.35）までで、右足が着くのは10番です。その間の8番と9番は両足とも浮いています。半周期後の18番と19番では左右の役割が入れ替わります。

## 床に合わせる前に確認するコマ

`run.csv` の8番では左足が床から約5.15cm、右足が約6.21cm離れていました。毎コマ、低い方の足が床に着くまで骨格を下げると、この瞬間に左足が着いてしまいます。

一方、`mix.csv` で下半身の小走りの割合 `lower_run` が0より大きく1未満になる最初の区間は147〜153番です。`pose` は切り替え中、各脚の周期の前半では床との距離を0に保ちます。この区間では右足がずっと0cmで、154番になると両足が浮きました。

READMEの指定どおりにBlenderで `mix.bvh` を毎秒30コマ、開始フレーム1、時間伸縮なしで読み込むと、CSVの153番と154番はフレーム154と155に当たります。別のキャラクターに動きを移すなら、154では右の靴底が床に残り、155では両足が離れるかを見比べてみてください。CSVが示すのは簡易骨格の足の高さです。移植先の靴底の厚みや、床に沿って足が滑っていないかは別に確かめる必要があります。

## 参考

- [Gait Motion 0.1.0の使い方と出力形式](https://github.com/na-bey/gait-motion/blob/2f1475b6e930bafd5151a8ceb9dda7fef9072965/README.md)
- [generate.py：足の高さと接地期間の計算](https://github.com/na-bey/gait-motion/blob/2f1475b6e930bafd5151a8ceb9dda7fef9072965/generate.py#L118-L182)
- [gait.py：歩きと小走りの切り替え](https://github.com/na-bey/gait-motion/blob/2f1475b6e930bafd5151a8ceb9dda7fef9072965/gait.py#L86-L103)
- [test_generate.py：接地の判定と骨格の検証](https://github.com/na-bey/gait-motion/blob/2f1475b6e930bafd5151a8ceb9dda7fef9072965/test_generate.py)
