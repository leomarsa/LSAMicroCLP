# Optional lossless recompression of the original IDAT stream. Requires zopfli.
from pathlib import Path
import zlib,zopfli.zlib
here=Path(__file__).resolve().parent
d=(here/'../../web/lsa.png').read_bytes()
assert d[37:41]==b'IDAT' and int.from_bytes(d[33:37],'big')==len(d)-57
raw=zlib.decompress(d[41:-16])
stream=zopfli.zlib.compress(raw,numiterations=20)
assert zlib.decompress(stream)==raw
(here/'lsa.deflate').write_bytes(stream)
