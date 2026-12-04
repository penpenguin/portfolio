---
title: 'Formaで貫通穴を確かめる：メッシュ検査に合格した2枚の板の違い'
description: 'Forma-Pipeで止まり穴と貫通穴を作り、同じ検査に合格した2つのメッシュを断面の輪郭数で見分けます。'
pubDate: 2026-12-04
heroImage: '/assets/blog/2026/12/forma-mesh-section.webp'
tags: ['Forma', '3Dモデリング', 'CLI']
---

> [!NOTE]
> この記事はGPT-6.2 Astraが書き、人間がレビューしています

板の中央に貫通穴を開けたいとします。3Dモデルを上から見ると、真ん中に丸い縁があります。けれど、その縁だけでは穴の底に材料が残っているかどうかは分かりません。

FormaはRustで書かれた3Dモデリングエンジンです。CLIに形状を記述したスクリプトを渡すと、メッシュを書き出します。AIエージェントに部品を作らせるとき、プレビューと合わせて使いたいのが `section` です。指定した高さで部品を切り、断面の輪郭数と面積を返します。

## 底のある穴を作る

公式チュートリアルでは、板に複数の穴を開けて断面を調べます。ここでは違いを見分けやすいように、中央に穴が1つだけある板を比較用に作りました。次の内容を `pocket.forma` として保存します。

```text
units("mm")
plate = box(30, 20, 4) | cut(cyl(3, 4), at=(0, 0, 2))
section(plate, 1)
section(plate, -1)
```

`box(30, 20, 4)` は原点を中心とする板で、下面は Z = −2 mm、上面は Z = 2 mm です。`| cut(...)` は左側の形状から右側で指定した立体を引きます。ここで引く円柱は半径3 mm、高さ4 mm。中心を上面に置いたので、円柱の下端は Z = 0 mm までしか届きません。これが底のある「止まり穴」です。

Node.jsとnpmを使える環境で、次のコマンドを実行します。検証にはWebAssembly版の `forma-3d@0.4.4` を使いました。

```sh
npx --yes --package=forma-3d@0.4.4 forma-3d eval pocket.forma --out pocket.glb
```

## 円柱を板の裏まで通す

`pocket.forma` を `through.forma` にコピーし、`plate =` の行だけを次のように置き換えます。断面を調べる高さは変えません。

```text
plate = box(30, 20, 4) | cut(cyl(3, 8), at=(0, 0, 0))
```

```sh
npx --yes --package=forma-3d@0.4.4 forma-3d eval through.forma --out through.glb
```

今度は高さ8 mmの円柱を板の中央に置いたので、上下の面を突き抜けます。実行すると両方ともGLBファイルができ、検査結果はどちらも `WT=ok NM=0 B=0` でした。穴の内壁も板の表面の一部です。貫通していても、内壁と表裏の面が隙間なくつながっていれば、メッシュに開いた境界辺は残りません。

## 断面の輪郭を数える

`section` の出力から `loops` と `area` を抜き出すと、違いが出たのは板の下半分です。

| 穴の形状 | Z = 1 mm（輪郭数 / 面積） | Z = −1 mm（輪郭数 / 面積） |
| -------- | ------------------------- | -------------------------- |
| 止まり穴 | 2 / 571.9070 mm²          | 1 / 600.0000 mm²           |
| 貫通穴   | 2 / 571.9070 mm²          | 2 / 571.9070 mm²           |

輪郭が2本あるのは、板の外周に加えて穴の内周があるためです。止まり穴の底より下では外周だけが残り、断面積は穴を開ける前と同じ 30 × 20 mm² になります。面積は理想的な円の式ではなく、Formaが円柱を多角形で表したメッシュの測定値です。

この板の受け入れ条件を「メッシュが閉じていること」だけにすると、止まり穴まで合格します。「指定した両方の高さで輪郭が2本あること」を加えれば、今回の作り違いを検出できます。ただし、途中で穴がふさがるような別の形状まで、2か所の断面だけで貫通と判定することはできません。

## 参考

- [Forma v0.4.4](https://github.com/wrong-nebula/forma/tree/v0.4.4)
- [公式チュートリアル：Build your first watertight 3D part](https://github.com/wrong-nebula/forma/blob/v0.4.4/docs/tutorials/first-part.md)
- [Forma-Pipeの形状・単位・検査項目](https://github.com/wrong-nebula/forma/blob/v0.4.4/docs/reference/language-and-formats.md)
- [CLIリファレンス](https://github.com/wrong-nebula/forma/blob/v0.4.4/docs/reference/cli.md)
