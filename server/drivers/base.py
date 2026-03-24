from abc import ABC, abstractmethod
from typing import AsyncIterator


class InputDriver(ABC):
    @abstractmethod
    async def read_lines(self) -> AsyncIterator[str]:
        yield ""
