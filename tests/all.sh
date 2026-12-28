#!/usr/bin/env bash
# Every check GitHub runs. Run this before a release (not only tests/run.mjs).
cd "$(dirname "$0")/.." || exit 1
bad=0; r(){ echo "== $*"; "$@" > /tmp/noeon-check.txt 2>&1 || { bad=1; echo "FAILED"; grep -a "^✗\|НЕ ПРОЙ\|^not ok\|Error" /tmp/noeon-check.txt | head -12; }; grep -a "^Всё пройдено" /tmp/noeon-check.txt; }
r node tests/run.mjs; r node tests/update.mjs; r node --test tests/lc-core.cjs
r python3 -m unittest discover -s tools -p 'test_*.py'; r python3 tools/validate_mc.py lc
r node tests/lc-browser.mjs; r node tests/lc-offline.mjs
[ $bad = 0 ] && echo "ВСЁ ПРОШЛО" || { echo "ЕСТЬ ОШИБКИ"; exit 1; }
