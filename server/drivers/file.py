import asyncio
import re
from pathlib import Path
from typing import AsyncIterator
from server.drivers.base import InputDriver


class FileDriver(InputDriver):
    def __init__(self, path: Path, mode: str = "batch",
                 speed_factor: float = 1.0,
                 timestamp_pattern: str = r"\[(\d{2}:\d{2}\.(\d{3}))\]"):
        self._path = path
        self._mode = mode
        self._speed_factor = speed_factor
        self._ts_re = re.compile(timestamp_pattern)

    async def read_lines(self) -> AsyncIterator[str]:
        lines = self._path.read_text(encoding="utf-8").splitlines()
        if self._mode == "batch":
            for line in lines:
                yield line
        else:
            prev_ms: float | None = None
            for line in lines:
                if self._speed_factor > 0:
                    curr_ms = self._parse_ms(line)
                    if curr_ms is not None and prev_ms is not None:
                        delay = (curr_ms - prev_ms) / 1000.0 * self._speed_factor
                        if delay > 0:
                            await asyncio.sleep(delay)
                    if curr_ms is not None:
                        prev_ms = curr_ms
                yield line

    def _parse_ms(self, line: str) -> float | None:
        m = self._ts_re.search(line)
        if not m:
            return None
        ts = m.group(1)
        parts = ts.split(":")
        minutes = float(parts[0])
        seconds = float(parts[1])
        return minutes * 60000 + seconds * 1000
