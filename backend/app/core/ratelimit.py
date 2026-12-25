import threading
import time
from collections import defaultdict, deque
from typing import Callable, Deque, Dict

from fastapi import HTTPException, Request, status


class SlidingWindowLimiter:
    """In-memory hit counter per key over a sliding time window (one process; resets on restart)."""

    def __init__(self, max_hits: int, window_seconds: int):
        self.max_hits = max_hits
        self.window = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, key: str, now: float) -> Deque[float]:
        q = self._hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        if not q:
            self._hits.pop(key, None)
            q = self._hits[key]
        return q

    def retry_after(self, key: str) -> int:
        """Seconds until `key` may try again; 0 if it is under the limit."""
        with self._lock:
            now = time.time()
            q = self._prune(key, now)
            if len(q) < self.max_hits:
                return 0
            return int(self.window - (now - q[0])) + 1

    def hit(self, key: str) -> None:
        with self._lock:
            now = time.time()
            self._prune(key, now).append(now)

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)


def too_many(retry_after: int, message: str = "Too many attempts. Please try again later.") -> HTTPException:
    minutes = max(1, round(retry_after / 60))
    return HTTPException(
        status.HTTP_429_TOO_MANY_REQUESTS,
        f"{message} Try again in about {minutes} minute{'s' if minutes != 1 else ''}.",
        headers={"Retry-After": str(retry_after)},
    )


def rate_limit(limiter: SlidingWindowLimiter, key_func: Callable[[Request], str], message: str) -> Callable:
    """FastAPI dependency that counts every call and rejects callers over the limit."""

    def dependency(request: Request) -> None:
        key = key_func(request)
        wait = limiter.retry_after(key)
        if wait:
            raise too_many(wait, message)
        limiter.hit(key)

    return dependency
