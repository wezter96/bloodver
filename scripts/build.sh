#!/bin/sh
set -eu
export PATH="$HOME/.blood/bin:/opt/homebrew/opt/llvm@22/bin:/opt/homebrew/opt/lld@22/bin:$PATH"
cd core
blood build . --emit cdylib --target wasm32-unknown-unknown -o ../bloodver.wasm
