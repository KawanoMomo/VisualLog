import asyncio
from typing import AsyncIterator
from server.drivers.base import InputDriver

try:
    import serial
except ImportError:
    serial = None


class UartDriver(InputDriver):
    def __init__(self, port: str, baudrate: int = 115200,
                 encoding: str = "utf-8"):
        if serial is None:
            raise ImportError("pyserial is required for UART. Install with: pip install pyserial")
        self._port = port
        self._baudrate = baudrate
        self._encoding = encoding

    async def read_lines(self) -> AsyncIterator[str]:
        ser = serial.Serial(self._port, self._baudrate, timeout=0.1)
        try:
            buffer = ""
            while True:
                data = await asyncio.get_event_loop().run_in_executor(
                    None, lambda: ser.read(ser.in_waiting or 1)
                )
                if data:
                    buffer += data.decode(self._encoding, errors="replace")
                    while "\n" in buffer:
                        line, buffer = buffer.split("\n", 1)
                        yield line.rstrip("\r")
                else:
                    await asyncio.sleep(0.01)
        finally:
            ser.close()
