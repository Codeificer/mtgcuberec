#!/usr/bin/env sh

set -eu

docker rm -f mtgcuberec-pgadmin 2>/dev/null || true
docker run -d \
  --name mtgcuberec-pgadmin \
  --network mtgcuberec_default \
  --restart unless-stopped \
  -p 5050:80 \
  --env-file pgadmin.env \
  -v "$(pwd)/pgadmin-servers.json:/pgadmin4/servers.json:ro" \
  -v "$(pwd)/pgadmin-connections:/pgadmin4/connection-auth-src:ro" \
  --entrypoint /bin/sh \
  dpage/pgadmin4:latest \
  -c 'cp /pgadmin4/connection-auth-src /var/lib/pgadmin/connection-auth && chmod 600 /var/lib/pgadmin/connection-auth && chown 5050:0 /var/lib/pgadmin/connection-auth && exec /entrypoint.sh'

docker network connect core-rec_default mtgcuberec-pgadmin
