FROM postgres:17-alpine
# Runs once, when the data volume is empty.
COPY init/ /docker-entrypoint-initdb.d/
# -h 127.0.0.1: only healthy after initialisation (the init server has no TCP).
HEALTHCHECK --interval=5s --timeout=3s --retries=20 \
  CMD pg_isready -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"
