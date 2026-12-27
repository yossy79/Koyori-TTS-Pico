"""Independently decode the binary model QR and check deployed license files."""
# SPDX-License-Identifier: Apache-2.0
from html.parser import HTMLParser
from urllib.parse import urlsplit
from PIL import Image
import zxingcpp
from build import ROOT, WEB, VOICE, SHA, sha256

data = (ROOT / VOICE / "model/pico.bin").read_bytes()
assert len(data) == 996 and sha256(data).hexdigest() == SHA
with Image.open(WEB / "model.png") as image:
    assert zxingcpp.read_barcode(image.convert("RGB")).bytes == data
for filename in ["NOTICE", "LICENSE", "LICENSE-model.md", "LICENSING.md",
                 VOICE+"NOTICE.md", VOICE+"MODEL_CARD.md", VOICE+"tatoeba.tsv"]:
    assert (ROOT / filename).read_bytes() == (WEB / filename).read_bytes(), filename


class CheckFiles(HTMLParser):
    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ("href", "src") and not urlsplit(value).scheme:
                path = (WEB / urlsplit(value).path).resolve()
                assert path.is_relative_to(WEB) and path.exists(), value


for page in WEB.glob("*.html"):
    CheckFiles().feed(page.read_text(encoding="utf-8"))
print("QR, notices and static links OK")
