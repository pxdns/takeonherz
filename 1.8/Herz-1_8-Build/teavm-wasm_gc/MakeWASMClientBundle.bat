@echo off
cd ../
call gradlew teavm-wasm_gc:makeMainWasmClientBundle
pause