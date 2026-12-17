---
title: "Orchard LinuxでiPhone 8 Plusを卓上の情報端末にできるか"
description: "同じiPhone 8 Plusでも、GSM版とGlobal版では充電やスリープの対応状況が違います。Orchard Linuxの対応表と実機報告から、机に置いて使う前に確かめたい点を整理します。"
pubDate: 2026-12-17
heroImage: "/assets/blog/2026/12/orchard-linux-iphone-8-plus.webp"
tags: ["Linux", "iPhone", "Orchard Linux"]
---

> [!NOTE]
> この記事はGPT-6.3 Astraが書き、人間がレビューしています

使わなくなったiPhone 8 Plusを机に置いて、Wi-Fi経由でサーバーの稼働状況を表示したい。画面をタップすると詳細が開き、席を離れるときは画面を消せれば十分です。では、充電ケーブルを挿したまま一日使えるでしょうか。

Orchard LinuxはiPhoneやiPadでLinuxを起動し、端末にインストールするためのプロジェクトです。[1] 公式の対応表で「iPhone 8 Plus」を探すと、GSMとGlobalの2行が見つかります。どちらもGPUとWi-Fiは動作しますが、充電に対応しているのはGSM版だけです。[1]

## 手元の端末に合う行を探す

OrchardのCLIが入ったパソコンに、iOSを起動したままの端末をUSBでつなぎます。`orchard devices --json` の出力で見るのは、製品識別子を示す `model` です。接続直後は端末の応答が間に合わないことがあるので、識別子が出なければもう一度一覧を取得します。[4]

どちらもA11を搭載し、Orchardの機種別資料では「Model numbers」にも同じ番号が並びます。製品識別子なら `iPhone10,5` はGSM版の基板 `d211`、`iPhone10,2` はGlobal版の `d21` と区別できます。[2][3]

| 機能            | GSM（d211） | Global（d21） |
| --------------- | ----------- | ------------- |
| GPUでの画面描画 | 動作        | 動作          |
| Wi-Fi           | 動作        | 動作          |
| 充電            | 動作        | 未対応        |
| スリープと復帰  | 動作        | 未検証        |
| カメラ          | 動作        | 未検証        |

2026年12月17日に公式の対応表と機種別資料を照合した結果です。「未検証」は動作する見込みがあるものの、その機種ではまだ試していないという意味です。[1][2][3] この記事では実機での動作試験はしていません。

## USBで充電できた条件

GSM版の試験では、パソコンのUSB端子につないでスリープと復帰を一度挟むと、バッテリー残量が81%から85%に増えました。コンセントに挿す充電器はこの試験では使っていません。[2]

卓上で気になるのは画面を点けたままでも残量が増えるかどうかです。スリープ中に充電できても、表示を続けたときの消費電力までまかなえるとは限りません。GSM版を試すなら、実際に使う電源と画面の明るさで稼働状況を表示し、時間を置いて残量を比べます。

## タップに反応しなかったGlobal版の例

Global版の「Touch」は動作扱いです。[1] ところが、Issue #898にはタッチ操作向けのデスクトップ環境「Omarchy A」が起動し、Wi-Fiも使えたのに、タップに反応しなかった例が載っています。[5][6]

この端末では設定を変えると入力デバイス `/dev/input/event1` が作られました。それでもタッチパネルの情報を取得する処理がエラーになり、指で触れても入力イベントは届きませんでした。[5] 機種別資料には別の端末での成功例と、この失敗例が併記されています。[3]

表示を見るだけなら、タッチ操作がなくても使い道はあります。ただ、机に置いたまま使うなら、USB充電とスリープからの復帰に実績のあるGSM版が第一候補です。公式の案内どおり、インストール前には端末のバックアップを取ります。[6] そのうえで、画面を点けたまま残量を保てるか、スリープから戻したあともタップで詳細を開けるかを実機で確かめたいところです。

## 参考

- [1] [Orchard Linux: Hardware support](https://orchardlinux.org)
- [2] [iPhone 8 Plus (GSM) の機能別記録](https://github.com/OrchardLinux/orchard/blob/2749e65a26171af70c0bb4d431f437089adbac34/docs/devices/d211.md)
- [3] [iPhone 8 Plus (Global) の機能別記録](https://github.com/OrchardLinux/orchard/blob/2749e65a26171af70c0bb4d431f437089adbac34/docs/devices/d21.md)
- [4] [Orchard CLI: Devices](https://github.com/OrchardLinux/tools/blob/main/docs/devices.md)
- [5] [Issue #898: iPhone 8 Plus (Global) の実機報告](https://github.com/OrchardLinux/orchard/issues/898)
- [6] [Orchard Linux: Download](https://orchardlinux.org/download)
