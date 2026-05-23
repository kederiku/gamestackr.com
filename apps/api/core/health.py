"""Endpoints `/health` (liveness) et `/readiness` (deps connectables).

Convention K8s / load balancers / cron monitoring :
- **liveness** = process up. Toujours `200 ok` si Django répond.
- **readiness** = process up ET dépendances accessibles (DB, cache).
  Si une dep est KO, on retourne `503` → le LB sort l'instance du pool.

Pas de DRF / pas d'auth : routes Django brutes, pas de throttling, ne
loggent pas en JSON pour ne pas polluer les métriques request_id.
"""

from __future__ import annotations

from django.core.cache import cache
from django.db import connection
from django.http import HttpRequest, JsonResponse


def liveness(request: HttpRequest) -> JsonResponse:
    """Simple OK — le process Django répond."""
    return JsonResponse({"status": "ok"})


def readiness(request: HttpRequest) -> JsonResponse:
    """Ping DB + cache. 503 si une dep est down."""
    checks: dict[str, str] = {}
    healthy = True

    # DB : un simple SELECT 1 valide la connectivité + le user/perms.
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        checks["database"] = "ok"
    except Exception as exc:  # pragma: no cover — défensif, dépend infra
        checks["database"] = f"error: {type(exc).__name__}"
        healthy = False

    # Cache (Redis en prod, LocMem en test) : roundtrip set+get.
    try:
        cache.set("__readiness__", "ping", timeout=5)
        if cache.get("__readiness__") != "ping":
            raise RuntimeError("cache roundtrip mismatch")
        checks["cache"] = "ok"
    except Exception as exc:  # pragma: no cover
        checks["cache"] = f"error: {type(exc).__name__}"
        healthy = False

    status = 200 if healthy else 503
    return JsonResponse(
        {"status": "ready" if healthy else "degraded", "checks": checks}, status=status
    )
