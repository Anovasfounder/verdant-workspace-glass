#!/bin/bash
set -euo pipefail
dir="${LEE_TTS:-/private/tmp/quicklee-narrator}"
mkdir -p "$dir/model/onnx"
cd "$dir"
if [ ! -f package/voices/af_heart.bin ]; then
  npm pack kokoro-js@1.2.1 --silent
  tar -xzf kokoro-js-1.2.1.tgz
fi
if [ ! -d node_modules/phonemizer ]; then
  npm install --no-audit --no-fund --ignore-scripts phonemizer@1.2.1
fi
if [ ! -d modules/onnxruntime ]; then
  python3 -m pip install --target modules --no-deps --only-binary=:all: numpy==1.26.4 onnxruntime==1.19.2
fi
for part in tokenizer.json onnx/model_quantized.onnx; do
  if [ ! -s "model/$part" ]; then
    curl -fLsS --retry 3 "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/$part" -o "model/$part.download"
    mv "model/$part.download" "model/$part"
  fi
done
