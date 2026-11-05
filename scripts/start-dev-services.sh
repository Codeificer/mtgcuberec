#!/usr/bin/env bash

set -euo pipefail

compose_file="mtg-main/docker-compose.yml"
medusa_database_container="mtgcuberec-medusa-postgres"

docker-compose -f "$compose_file" up -d medusa-postgres

# These services may have been created outside this Compose project. Starting
# an already-running container is harmless, and missing optional containers do
# not prevent the Medusa database from being initialized.
docker start \
  mtgcuberec-postgres \
  mtgcuberec-redis \
  mtgcuberec-mtg-postgres \
  "$medusa_database_container" >/dev/null 2>&1 || true

database_ready=false
for _attempt in {1..30}; do
  if docker exec "$medusa_database_container" pg_isready -U medusa -d medusa >/dev/null 2>&1; then
    database_ready=true
    break
  fi
  sleep 1
done

if [[ "$database_ready" != "true" ]]; then
  echo "Medusa PostgreSQL did not become ready on localhost:5434." >&2
  exit 1
fi

npm run db:migrate --workspace medusa-backend

core_migrations_ready=false
for _attempt in {1..30}; do
  # Use the configured connection instead of assuming the database is the local
  # Docker container; development may intentionally use an SSH tunnel.
  if npm run db:migrate:deploy --workspace mtg-main; then
    core_migrations_ready=true
    break
  fi
  sleep 1
done

if [[ "$core_migrations_ready" != "true" ]]; then
  echo "The configured MTGCubeRec database did not become ready for migrations." >&2
  exit 1
fi
