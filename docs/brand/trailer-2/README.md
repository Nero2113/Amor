# Amor trailer 2: images and transitions, no characters

`amor-trailer-2.mp4` (emotional soundtrack) and `amor-trailer-2-silent.mp4`: vertical 1080×1920, 69 s.

Four acts: loneliness (2:07am, "wyd", rain, "47 days. 0 dates.", a heartbeat) → the drop (bridge, LAGOS cut
out of the skyline, collage grid, danfo, logo) → nine features, each with its own transition (strips, radial
burst, torn paper, heartbeat zoom + heart burst, vertical blinds + tile shatter, light leak, iris, glitch +
strobe + confetti, gold flash) → strobe montage, photo wall, "Stop talking. Start dating.", end card (QR tag `trailer`).

Images: 14 made with Figma AI (no faces), in `source/img/`. Re-render: `node render.cjs`, then
`python3 sound2.py soundtrack2.wav`, then ffmpeg (see ../trailer/README.md).
