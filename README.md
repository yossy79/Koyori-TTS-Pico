# Koyori-TTS Pico

**996バイトの日本語音声モデルを、QRコード1枚でスマホに。**

[デモを開く](https://koyori.yosbase.dev/pico/)　·　[モデル入りQRを原寸で開く](https://koyori.yosbase.dev/pico/koyori-pico-996B.png)　·　[利用条件](https://koyori.yosbase.dev/pico/terms)

<a href="https://koyori.yosbase.dev/pico/koyori-pico-996B.png"><img src="docs/koyori-pico-996B.png" width="411" alt="スマホ用QRコード。F_Color の重み996バイトとデモのURLを収録。"></a>

話者 Koyori の F_Color を使ったブラウザーデモです。QRを読み取るまで声は出ません。

- **スマホのカメラで読む**　上のQRからリンクを開き、「再生する」を押します。
- **今の端末だけで試す**　[デモ](https://koyori.yosbase.dev/pico/)の「この画面のQRを読み込む」を押し、読み取りが終わったら「再生する」を押します。カメラは不要です。

どちらも例文を選んだり、自分でかなを入力したりできます。24 kHz・16 bit・モノラルのWAV保存にも対応しています。

合成はブラウザー内で完結します。入力した文章や音声は送信せず、共有リンクにも含めません。初回はページと発声器を読み込むために通信が必要です。

## Cloudflare Pages

| 項目 | 設定 |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Root directory | リポジトリのルート（空欄） |
| Build command | 空欄 |
| Build output directory | `docs` |

配信に必要なファイルはすべて [docs/](docs/) にあります。配布画像、画面のQR、「リンクをコピー」のリンク先はすべて [本番デモ](https://koyori.yosbase.dev/pico/) です。読み取りにくいときはQRをタップして拡大できます。

リンク先を変更するときは [transport.mjs](docs/transport.mjs) の `DEMO_URL` を更新し、「この画面のQRを読み込む」を押してから「QRを保存」で配布画像を作り直します。`docs/koyori-pico-996B.png` とこの文書のリンク、検証先も更新してください。

## 入力例

| 読ませたい文 | 入力 |
| --- | --- |
| こんにちは、こよりピコです。 | `こんにちわ、こより\|ぴ↓こです。` |
| 青い海を、ゆっくり眺めていました。 | `あお↓い\|う↓みを、ゆっく↓り\|ながめ↓ていました。` |
| 明日、雨が降るの？ | `あした、あ↓めが\|ふ↓るの？` |

ひらがな・カタカナを発音どおりに入力します。アクセントのまとまりは空白または `|`、アクセント核の直後は `↓`、長音は `ー` で指定できます。記号は省略可能です。漢字や数字の読み展開は含みません。入力は160文字、合成長は最大約36秒です。

## 996バイトに収まる仕組み

モデルが音の長さ・高さ・音色を予測し、ブラウザーの発声器が波形を合成します。16次元の残差層を4回使い回すことで、その層の重みを1組だけ持ちます。重みとバイアスは4ビットに量子化しています。

**4ビット量子化後のモデルの非圧縮サイズが996バイト**です。1,944個の値が972バイト、量子化スケールが20バイト、識別子が4バイトです。ZIPやgzipなどの追加圧縮は使いません。かな処理、発声器、QRの処理、画面、作業メモリは別です。モデルの構造と変更点は[モデルカード](speakers/koyori/MODEL_CARD.md)を参照してください。

## QRと読み込み

URLの `#P1.` 以降に [pico.bin](speakers/koyori/model/pico.bin) の全バイトを格納します。5バイトごとに大文字の36進数8桁、末尾1バイトは2桁とし、合計1,594文字をQRの英数字モードで記録します。

- モデル入りリンクを開くと、ブラウザーがフラグメントから重みを復元します。追加のQR画像やモデルファイルは取得しません。
- 通常のURLでは [配布用QR画像](docs/koyori-pico-996B.png) を表示し、ボタンを押した時点で実際の表示用キャンバスからQRを読み取ります。別のモデルへの切り替えや自動読み込みは行いません。

どちらの経路でもSHA-256を検証してから音声合成を始めます。破損や別モデルを検出すると再生できません。[バイナリQR](docs/model.png) は検証用の別形式で、デモの起動には使いません。

## ローカル確認

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

[ローカルのデモ](http://127.0.0.1:8000/)を開きます。ローカルやプレビューで生成したQRも本番デモを開きます。Web Cryptoとモジュール形式のWeb Workerをサポートするブラウザーが必要です。

## 開発時の検証

Node.js 22以降で `node tools/test.mjs` を実行すると、スマホ用QRの往復、破損検出、かな処理、例文のWAV形式とサンプル数を確認できます。以下は画像・規約の確認や再生成が必要な場合のみ使います。

```sh
python -m pip install -r tools/requirements.txt
python tools/check.py
python tools/build.py
```

`tools/build.py` は配信用のバイナリQR、利用条件のページ、規約と出典のコピーを再生成します。Cloudflare Pagesで実行する必要はありません。

## ライセンス

[Koyori-TTS Nano v2.0.3](https://github.com/yossy79/Koyori-TTS-Nano/tree/v2.0.3) の条件を引き継いでいます。今回の F_Color の提供は権利者の個別許諾に基づきます。

| 対象 | 条件 |
| --- | --- |
| 自作コード | [Apache-2.0](LICENSE)・[NOTICE](NOTICE) |
| 自作の技術解説・測定資料 | [CC BY 4.0](LICENSING.md) |
| モデルとQR内の重み | [Koyori Model License 2.0](LICENSE-model.md)・[Koyori Voice Terms 1.0](speakers/koyori/NOTICE.md) |
| 生成音声 | [Koyori Voice Terms 1.0](speakers/koyori/NOTICE.md) |
| データの出典・ライブラリ | [第三者の権利表示](THIRD_PARTY_NOTICES.md) |

モデルを再配布するときは、共通規約と話者規約、必要な権利表示とライセンスを添付し、変更内容を明記してください。ウェブで利用者に提供する場合も、話者と条件を表示してください。
