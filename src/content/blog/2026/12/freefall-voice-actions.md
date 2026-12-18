---
title: "Freefallはポインターを動かさずにどうやってMacを操作するのか"
description: "FreefallのBackgroundとDry-runはどちらもポインターが動きません。公式テストをたどり、背面のアプリで検索が実行されたかを確かめる方法と、画面の共有範囲を絞る設定を紹介します。"
pubDate: 2026-12-18
heroImage: "/assets/blog/2026/12/freefall-voice-actions.webp"
tags: ["Freefall", "macOS", "Accessibility"]
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

原稿を書いている間に、別のアプリで名前を検索してほしい。音声やテキストで画面操作を頼めるFreefallのMac版なら、手元のポインターを動かさずに検索欄へ文字を入力し、ボタンを押せます。[1]

ポインターを見ているだけでは、検索が済んだのか、操作予定を表示しただけなのかはわかりません。設定を変えずに使うと、Macアプリは実際に操作するBackground、コマンドラインの `freefall run` は操作予定を表示するだけのDry-runで動きます。[2]

## 背面のアプリに入力が届く仕組み

Freefall 0.3.0のMac版を使うには、Appleシリコン搭載のMacとmacOS 14以降が必要です。[3]

実際のマウスやキーボードを使うDriveと違い、BackgroundではFreefallがmacOSのアクセシビリティ機能を使って入力欄にフォーカスを合わせたり、ボタンを押したりします。この方法が使えない場合も、入力の送り先を対象のアプリに限ります。別のアプリを最前面に置いたまま作業を続けられるのはこのためです。[2]

## 検索の完了をどこで確かめるか

Freefallの公式テストでは専用のMacアプリ `FixtureApp` を背面で起動します。スクリプトは検索欄とSearchボタンの位置をそれぞれの識別子から調べ、Freefallに「検索欄をクリック」「`Jev` と入力」「Searchボタンをクリック」の順で指示します。[4]

検索欄に `Jev` が入っただけでは、検索まで済んだとは限りません。そこで手がかりになるのが、最初は `No search yet` と表示されている結果欄です。`FixtureApp` の `search()` は検索欄が空なら `Type something first`、文字があれば `Results for` に続けて入力した文字を表示します。[5]

テストはアクセシビリティ機能を使って検索欄と結果欄を読み取ります。最後の合否判定で確かめるのは、結果欄が `Results for Jev` で、操作後に最前面にあるアプリが `FixtureApp` ではないことです。[4]

READMEによると、このテストで最前面のアプリは変わりませんでした。[2] ただし、スクリプトは操作前後のアプリ名を記録しても、その一致までは合格の条件にしていません。[4] 原稿を書いていたエディタが前面に残ったかを確かめるなら、ログに並ぶ操作前後のアプリ名も見比べます。

また、このテストはモデルの代わりに `fake:scripted` を使い、クリック位置も入力内容もスクリプトで指定しています。[4] 指定した操作が背面のアプリに届くかを調べるテストなので、音声から人名を聞き取れるか、初めて見る画面で検索欄を見つけられるかはわかりません。

## 画面の共有範囲を絞る

原稿をモデルに見せずに別のアプリで検索したいなら、Backgroundを選ぶだけでは足りません。画面の共有範囲は `Settings > Privacy` で別に選びます。初期設定は画面全体で、Private modeにすると選んだアプリのウィンドウだけが対象になります。[6]

公式テストでも `--mode background` に加えて `--target-app FixtureApp --capture app` を指定しています。[4] ここで選ぶ単位はウィンドウではなくアプリです。たとえば同じブラウザで原稿と検索画面を横に並べていると、ブラウザを指定しても原稿まで共有対象に入ります。[6]

ボタンの場所を教えてほしいだけならGuide、実行前に操作予定を見たいならDry-runを選べます。Backgroundでは別のアプリで入力を続けても処理は止まりません。途中で止めるには1秒以内にEscを2回押します。[2]

## 参考

1. [Freefall](https://github.com/walidboulanouar/freefall)
2. [Freefall README（参照時点）](https://github.com/walidboulanouar/freefall/blob/6557f210e3569c6496ae322391da630d515460d6/README.md)
3. [Freefall v0.3.0](https://github.com/walidboulanouar/freefall/releases/tag/v0.3.0)
4. [Backgroundのテスト手順](https://github.com/walidboulanouar/freefall/blob/6557f210e3569c6496ae322391da630d515460d6/app/scripts/e2e_background.sh)
5. [FixtureAppの実装](https://github.com/walidboulanouar/freefall/blob/6557f210e3569c6496ae322391da630d515460d6/app/Sources/FixtureApp/main.swift)
6. [What leaves your computer](https://github.com/walidboulanouar/freefall/blob/6557f210e3569c6496ae322391da630d515460d6/docs/what-leaves-your-computer/index.html)
