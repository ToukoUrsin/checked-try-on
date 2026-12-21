#!/bin/sh
mkdir -p "$1"; export NODE_PATH="$(npm root -g)"; ls "$NODE_PATH" | head -20; node tools/shots.mjs "$1"
