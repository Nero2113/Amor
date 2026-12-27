# Amor animated trailer

`amor-trailer.mp4` (with an original soundtrack and sound effects) and `amor-trailer-silent.mp4` (add a
trending sound in CapCut): vertical 1080×1920, 70 s, for Reels, TikTok and WhatsApp Status.

Inspired by the format of David's animated videos (a fake app UI as the story, stacked strips, typing,
decoding text, glitch cuts, a chapter timeline, sticker cut-outs), made in Amor's own style with the cast.

Story: "Day 47 of the talking stage" → "Can't find a date. 1 thing missing." → the cast → amor → nine
features (Discover, Voice intros, Prompts, It's a match + 72 hours, Chat, Plan a date, Safety, What's on,
Amor Plus) → "0 things missing. Date found." → end card with a QR code tagged `trailer`.

## Re-render

`source/trailer.html` draws any moment of the trailer with `seek(seconds)`. From `source/`:

1. `node render.cjs` (needs Playwright) writes 2,100 frames to `frames/`.
2. `python3 sound.py soundtrack.wav` makes the soundtrack.
3. `ffmpeg -framerate 30 -i frames/%05d.jpg -i soundtrack.wav -c:v libx264 -crf 20 -pix_fmt yuv420p -c:a aac -shortest amor-trailer.mp4`
