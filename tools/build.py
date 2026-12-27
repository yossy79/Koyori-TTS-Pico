"""Recreate the static model QR and readable notices. No build step on Pages."""
# SPDX-License-Identifier: Apache-2.0
from pathlib import Path
from html import escape
from hashlib import sha256
from shutil import copyfile
import re
import segno

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "docs"
VOICE = "speakers/koyori/"
SHA = "b7c6545191264cb9dbb7c52cd2c662cd1d7acb95df672f7422971034411e37a0"


def write(path, text):
    (WEB / path).write_bytes((text.rstrip() + "\n").encode("utf-8"))


def section(path):
    """Render the repository's fixed headings, paragraphs and links."""
    content = (WEB / path).read_text(encoding="utf-8")
    parts = []
    for raw in content.splitlines():
        if not raw.strip():
            continue
        line = escape(raw)
        tag = "p"
        if line.startswith("# "):
            tag, line = "h2", line[2:]
        elif line.startswith("## "):
            tag, line = "h3", line[3:]
        elif line.startswith("- "):
            line = "・" + line[2:]

        def link(match):
            label, url = match.groups()
            if not url.startswith("https://"):
                file = ((WEB / path).parent / url).resolve()
                assert file.is_file(), url
                url = file.relative_to(WEB).as_posix()
            return f'<a href="{url}">{label}</a>'

        line = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, line)
        line = re.sub(chr(96) + "([^" + chr(96) + "]+)" + chr(96), r"<code>\1</code>", line)
        parts.append(f"<{tag}>{line}</{tag}>")
    return "\n".join(parts)


def main():
    data = (ROOT / VOICE / "model/pico.bin").read_bytes()
    assert len(data) == 996 and sha256(data).hexdigest() == SHA
    code = segno.make(data, mode="byte", error="m", micro=False, boost_error=False)
    code.save(str(WEB / "model.png"), scale=8, border=4)
    (WEB / VOICE).mkdir(exist_ok=True, parents=True)
    for path in ["LICENSE", "NOTICE", "LICENSE-model.md", "LICENSING.md",
                 VOICE+"NOTICE.md", VOICE+"MODEL_CARD.md", VOICE+"tatoeba.tsv"]:
        copyfile(ROOT / path, WEB / path)
    credits = "THIRD_PARTY_NOTICES.md"
    write(credits, (ROOT / credits).read_text(encoding="utf-8").replace("(docs/licenses/", "(licenses/"))
    write("terms.html", f"""<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>利用条件 ｜ Koyori-TTS Pico</title>
  <link rel="icon" href="./icon.svg">
  <link rel="stylesheet" href="./style.css">
</head>
<body class="terms">
<header><nav class="wrap">
  <a href="./" class="brand"><img width="35" height="35" alt="" src="./icon.svg">Koyori-TTS <em>Pico</em></a>
  <a href="./">デモへ戻る</a>
</nav></header>
<main class="wrap">
<h1>利用条件とクレジット</h1>
<p>このデモの話者は Koyori です。音声には話者規約、モデルには共通規約と話者規約が適用されます。</p>
<p>下記の規約は Koyori-TTS Nano v2.0.3 から引き継いでいます。<a href="LICENSING.md">配布物ごとの利用条件</a>もご確認ください。</p>
{section(VOICE+'NOTICE.md')}
{section('LICENSE-model.md')}
{section(VOICE+'MODEL_CARD.md')}
<h2>コードと技術資料</h2>
<p>自作コードは <a href="LICENSE">Apache License 2.0</a> と <a href="NOTICE">NOTICE</a>、自作の技術解説と測定資料は <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> です。資料の著者 yossy、資料名、出典、ライセンス、変更の有無を表示してください。規約本文、第三者の文章、名称・ロゴはこれらの許諾対象外です。</p>
{section(credits)}
<p><a href="./">デモへ戻る</a></p>
</main></body></html>""")
    print("Wrote docs/model.png", code.designator, "and notices")


if __name__ == "__main__":
    main()
