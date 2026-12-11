# Decode a JPEG/PNG to raw RGBA for the Node eval: 8-byte header (width, height as little-endian uint32) + bytes.
# PIL only decodes; every measurement step runs in public/js/measure.js, the same file the browser runs.
import sys, struct
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA')
with open(sys.argv[2], 'wb') as f:
    f.write(struct.pack('<II', im.width, im.height)); f.write(im.tobytes())
