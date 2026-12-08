#!/bin/sh
# Run the live Clothsy try-ons for a case file (sequential; cached by input hash). Needs CLOTHSY_HACK_API_KEY or CLOTHSY_API_KEY in env.
set -e
W=${W:?set W to the work dir with tools/tryon_cached.py}
python3 - "$1" <<'PY' > /tmp/cases.tsv
import json,sys
for c in json.load(open(sys.argv[1])): print(c['person'].lstrip('/'), c['garment'].lstrip('/'), c['meta']['title'], c['tryon'].lstrip('/'), sep='\t')
PY
while IFS="$(printf '\t')" read -r P G TITLE OUT; do
  [ -f "$OUT" ] && { echo "have $OUT"; continue; }
  uv run -q --with requests python3 "$W/tools/tryon_cached.py" "$P" "$G" "$TITLE" "$OUT" --tag baseline30 || echo "FAILED $OUT"
done < /tmp/cases.tsv
