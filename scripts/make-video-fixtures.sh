#!/usr/bin/env bash
# Test clips for the video checker (tests/unit/photos/video.test.ts): synthetic colour patterns, no people.
# Each carries a made-up location tag (Lagos Island) so the tests can prove it is stripped.
set -euo pipefail
cd "$(dirname "$0")/../tests/fixtures/video"
LOC="+06.4550+003.3841/"
SRC=(-f lavfi -i "testsrc2=size=160x284:rate=15")
ffmpeg -v error -y "${SRC[@]}" -t 3 -c:v libx264 -pix_fmt yuv420p -metadata location="$LOC" -metadata creation_time=2026-12-01T10:00:00Z -movflags +faststart+use_metadata_tags -f mp4 short-faststart.mp4
ffmpeg -v error -y "${SRC[@]}" -t 3 -c:v libx264 -pix_fmt yuv420p -metadata location="$LOC" -metadata creation_time=2026-12-01T10:00:00Z -f mov short.mov
ffmpeg -v error -y "${SRC[@]}" -t 17 -c:v libx264 -pix_fmt yuv420p -crf 45 -f mp4 long.mp4
ffmpeg -v error -y -f lavfi -i "sine=frequency=440:duration=3" -c:a aac -f mp4 audio-only.mp4
# Landscape frames plus a "turn 90°" flag, like a phone held upright (remuxed so the flag is kept).
ffmpeg -v error -y -f lavfi -i "testsrc2=size=284x160:rate=15" -t 2 -c:v libx264 -pix_fmt yuv420p -f mp4 landscape.tmp.mp4
ffmpeg -v error -y -display_rotation 90 -i landscape.tmp.mp4 -c copy rotated.mp4 && rm landscape.tmp.mp4
printf 'not a video at all' > not-video.mp4
ls -l
