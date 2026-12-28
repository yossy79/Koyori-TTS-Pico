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
with Image.open(WEB / "koyori-pico-996B.png") as image:
    url = zxingcpp.read_barcode(image.convert("RGB")).text
    base, body = url.split("#P1.")
    assert base == "https://koyori.yosbase.dev/pico/" and len(body) == 1594
    recovered = b"".join(int(body[i:i+8], 36).to_bytes(5 if i < 1592 else 1, "big")
                         for i in range(0, len(body), 8))
    assert recovered == data
for filename in ["NOTICE", "LICENSE", "LICENSE-model.md", "LICENSING.md",
                 VOICE+"NOTICE.md", VOICE+"MODEL_CARD.md", VOICE+"tatoeba.tsv"]:
    assert (ROOT / filename).read_bytes() == (WEB / filename).read_bytes(), filename


class CheckFiles(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if tag == "a" and key == "href":
                self.links.append(value)
            if key in ("href", "src") and not urlsplit(value).scheme:
                path = (WEB / urlsplit(value).path).resolve()
                assert path.is_relative_to(WEB) and path.exists(), value


for page in WEB.glob("*.html"):
    check = CheckFiles()
    check.feed(page.read_text(encoding="utf-8"))
    if page.name == "index.html":
        # The .html redirect at the public proxy drops the /pico/ prefix.
        assert check.links.count(base + "terms") == 2, check.links
        assert (WEB / "terms.html").is_file()
print("Binary QR, production URL QR, notices and static links OK")
