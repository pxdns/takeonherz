#!/bin/sh
cd ../
chmod +x gradlew
./gradlew teavm-wasm_gc:makeMainWasmClientBundle
