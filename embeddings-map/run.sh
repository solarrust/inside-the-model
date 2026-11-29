#!/bin/sh
# Full run: articles → embeddings → maps and reports → experiments → demo data.
# The first run downloads Doka (~14 MB) and two models (~340 MB) into .cache/.
set -e
cd "$(dirname "$0")"
[ -d data/doka ] || {
  git clone -q --depth 1 --filter=blob:none --sparse https://github.com/doka-guide/content.git data/doka
  git -C data/doka sparse-checkout set --no-cone '/*/*/index.md'
}
[ -d node_modules ] || npm install
node prepare.mjs
for m in e5 gemma; do
  node embed.mjs $m 2>&1 | grep -v -i warn | tail -1
  node analyze.mjs $m > /dev/null
  node experiments.mjs $m 2>&1 | grep -v -i warn > results/$m-experiments.txt
done
node build-demo-data.mjs
