# Founder sticker pack

16 die-cut stickers for everyday work chats, in Quicklee colours. Lee is read straight from the official logo file.

- `Quicklee-Sticker-Sheet.png`: all 16 on one page, 3277 x 4915.
- `chat/`: 512 x 512 WebP with a clear background, each under 100 KB, the size WhatsApp asks for.
- `png/`: the 4096 x 4096 PNGs. They are about 52 MB together, so git leaves them out. Make them again in about two minutes:

```bash
node render.cjs /tmp/art 4096 && python3 finish.py /tmp/art /tmp/full && python3 pack.py /tmp/full
```

`art.js` holds the drawings, `finish.py` adds the print dots, white edge and shadow, `pack.py` makes the sizes and the sheet.
