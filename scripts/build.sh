#!/bin/sh
set -eu
export PATH="$HOME/.blood/bin:/opt/homebrew/opt/llvm@22/bin:/opt/homebrew/opt/lld@22/bin:$PATH"
export BLOOD_WASM_LD="$PWD/scripts/wasm-link.py"
cd core
blood build . --emit cdylib --target wasm32-unknown-unknown -o ../bloodver.wasm
