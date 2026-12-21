#!/bin/sh
# runs every test file; stops at the first failure
for f in test/*.mjs; do node "$f" > /tmp/t.log 2>&1 && echo "$f: $(tail -1 /tmp/t.log)" || { tail -20 /tmp/t.log; exit 1; }; done
