set -e
mkdir -p dist/assets
cp index.html dist/index.html
for f in assets/*.webp.b64; do base64 -d "$f" > "dist/assets/$(basename "$f" .b64)"; done
cat assets/night-video.mp4.b64.part* | base64 -d > dist/assets/night-video.mp4
ls -la dist dist/assets
