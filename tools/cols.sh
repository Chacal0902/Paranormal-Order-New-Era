#!/bin/bash
# usage: cols.sh pdf out.txt  -> texto por coluna (esquerda depois direita) de cada página
pdf=$1; out=$2; n=$(pdfinfo "$pdf" | awk '/Pages/{print $2}')
: > "$out"
for p in $(seq 1 $n); do
  echo "=== PAG $p ===" >> "$out"
  pdftotext -f $p -l $p -x 0 -y 0 -W 291 -H 780 "$pdf" - 2>/dev/null >> "$out"
  echo "--- col2 ---" >> "$out"
  pdftotext -f $p -l $p -x 291 -y 0 -W 291 -H 780 "$pdf" - 2>/dev/null >> "$out"
done
