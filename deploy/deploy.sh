#!/usr/bin/env bash
# Выкладка Orbital Live. Архив orbital.tar (site/ + эти файлы) уже распакован в /opt/orbital.
set -euo pipefail
cd "$(dirname "$0")"
docker compose up -d --remove-orphans
for i in $(seq 1 20); do
  if docker exec orbital wget -q -O /dev/null http://127.0.0.1/; then
    echo "готово: $(ls site/static/js | grep -c js) js-файлов, $(du -sh site | cut -f1)"
    exit 0
  fi
  sleep 1
done
echo "orbital не ответил за 20 с: docker logs orbital --tail 50" >&2
exit 1
