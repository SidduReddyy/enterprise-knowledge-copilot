import time
from collections import defaultdict, deque
from typing import Dict, Tuple
from fastapi import Request, HTTPException, status


class SlidingWindowRateLimiter:
    """
    In-memory Sliding Window Rate Limiter.
    Tracks request timestamps within a moving 60-second window per client IP or authenticated user identifier.
    Returns HTTP 429 Too Many Requests with Retry-After header when threshold is breached.
    """

    def __init__(self, default_limit: int = 60, window_seconds: int = 60):
        self.default_limit = default_limit
        self.window_seconds = window_seconds
        # Mapping: client_identifier -> deque of request timestamps
        self.history: Dict[str, deque] = defaultdict(deque)

    def is_allowed(self, client_id: str, limit: int = None) -> Tuple[bool, int]:
        """
        Checks whether client_id is within rate limits.
        Returns (is_allowed: bool, retry_after_seconds: int).
        """
        now = time.time()
        max_requests = limit or self.default_limit
        timestamps = self.history[client_id]

        # Evict timestamps older than the window
        cutoff = now - self.window_seconds
        while timestamps and timestamps[0] < cutoff:
            timestamps.popleft()

        if len(timestamps) >= max_requests:
            # Oldest timestamp determines when the next slot opens
            oldest = timestamps[0]
            retry_after = max(1, int(oldest + self.window_seconds - now))
            return False, retry_after

        # Record this request
        timestamps.append(now)
        return True, 0

    def check_limit(self, request: Request, limit: int = None):
        """FastAPI dependency callable for route protection."""
        # Identify by forwarded IP or client host
        forwarded = request.headers.get("X-Forwarded-For")
        if forwarded:
            client_id = forwarded.split(",")[0].strip()
        elif request.client:
            client_id = request.client.host
        else:
            client_id = "127.0.0.1"

        allowed, retry_after = self.is_allowed(client_id, limit=limit)
        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Rate limit exceeded: maximum {limit or self.default_limit} requests per minute.",
                headers={"Retry-After": str(retry_after)},
            )


rate_limiter = SlidingWindowRateLimiter(default_limit=120)


def rate_limit(limit: int = 60):
    """Dependency generator for custom endpoint rate limits."""
    def dependency(request: Request):
        rate_limiter.check_limit(request, limit=limit)
    return dependency
