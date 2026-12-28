FROM redis:7-alpine
USER redis
# Tokens are short-lived, so nothing is persisted to disk.
CMD ["sh", "-c", "exec redis-server --requirepass \"${REDIS_PASSWORD:?required}\" --save '' --appendonly no"]
HEALTHCHECK --interval=5s --timeout=3s --retries=10 \
  CMD REDISCLI_AUTH="$REDIS_PASSWORD" redis-cli ping | grep -q PONG
