import json
import time
import uuid
import logging
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger("enterprise_copilot.audit")


class StructuredLoggingMiddleware(BaseHTTPMiddleware):
    """
    Structured JSON Logging and Audit Middleware:
    - Generates unique X-Request-ID for distributed tracing.
    - Captures request duration, endpoint, method, status code, and IP.
    - Emits structured JSON log lines compliant with enterprise observability tools (Datadog, CloudWatch, Splunk).
    """

    async def dispatch(self, request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        start_time = time.time()

        try:
            response: Response = await call_next(request)
        except Exception as exc:
            duration_ms = round((time.time() - start_time) * 1000, 2)
            log_entry = {
                "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": 500,
                "duration_ms": duration_ms,
                "client_ip": request.client.host if request.client else "unknown",
                "error": str(exc),
            }
            logger.error(json.dumps(log_entry))
            raise exc

        duration_ms = round((time.time() - start_time) * 1000, 2)

        # Inject tracing headers
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Response-Time-Ms"] = str(duration_ms)

        # Skip noisy polling or static health checks in high-volume logging
        if request.url.path != "/api/v1/health":
            log_entry = {
                "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": duration_ms,
                "client_ip": request.client.host if request.client else "unknown",
            }
            if response.status_code >= 400:
                logger.warning(json.dumps(log_entry))
            else:
                logger.info(json.dumps(log_entry))

        return response
