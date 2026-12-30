---
title: "SkyfallはMacの画面でクリック先をどう見つけるのか"
description: "配送通知のメールを例に、Skyfallがボタンの名前、画面上の文字、絵をどう使い分けるのかを追います。候補を選んだあとでクリックを取りやめる条件も見てみます。"
pubDate: 2026-12-30
heroImage: "/assets/blog/2026/12/skyfall-click-targets.webp"
tags: ["macOS", "Skyfall", "Gemma", "アクセシビリティ"]
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

配送通知のメールを開くと、上部に「Archive」、本文に「Track parcel」というボタンが見えます。どちらも名前を読めば押せそうです。ところが、Skyfallがアプリから受け取ったボタンの一覧に、荷物を追跡する「Track parcel」はありません。

Skyfallは音声や文字で指示すると、Mac上で次の操作を提案し、許可したアプリでクリックや文字入力をするツールです。画面の読み取りも、操作の判断に使うGemma 4 E2Bの推論もMac上で行います。

冒頭のメールはSkyfallの動作を説明するために作られた架空の画面です。[公式の図](https://github.com/PycKamil/skyfall/blob/v0.4.1/docs/images/click-cascade.png)には、この画面で実際に指示を変えて試した結果が載っています。

## ボタンの名前を言う場合と用件を伝える場合

macOSのアクセシビリティツリーには、アプリが公開している画面要素の種類や名前が並びます。この例では `Reply`、`Forward`、`Archive` がそれぞれ `AXButton` として登録されています。

`Click Archive` と頼むと、指示から動詞を除いた `Archive` に一致するボタンは一つです。Skyfallはモデルを呼ばずにクリック先を決めました。

一方、`Pass this message on to someone`（このメールを誰かに転送して）という指示には、ボタンの名前が出てきません。ここではGemmaが一覧の各候補を採点し、`Forward` を選びました。Skyfallは候補の順番を入れ替え、もう一度同じボタンを選ぶか確かめます。

再判定の効果がわかるのが `Write back to the sender`（差出人に返事を書いて）という指示です。並べ替えたあとのスコアが下がり、Skyfallはすぐにクリックせず「Replyのことですか？」と聞き返しました。

## 画像の中にあるボタンとトラック

メール本文にはトラックの絵があり、その下に青い「Track parcel」ボタンがあります。どちらも画像の一部で、アクセシビリティツリーには含まれていません。

`Press the Track parcel button` と指示したときは、Skyfallがスクリーンショットから読み取った文字の中に、指定と一致する行が一つありました。その行の位置がクリック先です。

一方、`Click the picture of the truck` と頼んでも、画面のどこにも `truck` とは書いてありません。そこでGemmaが画像を見てトラックの位置を示しました。どちらの例でもSkyfallはクリックの前に利用者に確認を求めました。

一覧にないものを何でも画像から探すわけではありません。SkyfallがGemmaにクリック先の座標を求めるのは、指示の中でボタンや写真など目に見える対象を指定した場合に限られます。

配送状況を調べたいなら、プレビューで青い「Track parcel」を指しているか確かめてください。トラックの絵を正しく指せても、そこを押して追跡ページが開くとは限りません。

## クリック直前の再確認

候補を選んでから画面が変わることもあります。Skyfallの公開テストで比較できるのは、`Search` という要素を右に移した場合と、さらにその真下に複製を置いた場合です。

移動しただけなら、一致する要素は一つです。テストでは新しい位置の中央にマウスの押下イベントを送ることを確かめます。複製がある場合は逆に、イベントを一つも送らずに操作を取りやめ、利用者に聞き返すことを確かめます。

候補の並べ替えで調べるのは、一覧の順番を変えてもモデルが同じ要素を選ぶかどうかです。クリック直前にはその要素を今の画面でも一つに絞れるかを調べます。最初の判定だけではあとから増えたボタンを区別できません。

アルファ版のSkyfall 0.4.1を使うには、macOS 27以降を搭載したAppleシリコンのMacが必要です。初期設定ではアクセシビリティと画面収録の許可を求められます。アプリの操作を許可するか聞かれたときに `Just Show Me` を選べば、実際にはクリックせずに候補を確認できます。まずは同じ画面でボタンの名前と用件をそれぞれ伝え、同じ場所を指すか比べてみてください。

## 参考

- [Skyfall for macOS](https://skyfallmac.github.io/)
- [Skyfall 0.4.1 リリースノート](https://github.com/PycKamil/skyfall/releases/tag/v0.4.1)
- [README：クリック先を決める手順](https://github.com/PycKamil/skyfall/blob/v0.4.1/README.md#decision-cascade)
- [メール画面と指示の定義](https://github.com/PycKamil/skyfall/blob/v0.4.1/scripts/make_click_diagram.py#L31-L62)
- [候補の並べ替えと再判定](https://github.com/PycKamil/skyfall/blob/v0.4.1/swift/Sources/SkyfallCore/Cascade.swift#L1073-L1103)
- [操作対象が移動したときのテスト](https://github.com/PycKamil/skyfall/blob/v0.4.1/swift/Tests/SkyfallSessionTests/LiveControlTests.swift#L1144-L1176)
