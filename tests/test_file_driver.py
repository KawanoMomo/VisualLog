import asyncio
from pathlib import Path
from server.drivers.file import FileDriver

FIXTURES = Path(__file__).parent / "fixtures"


def test_batch_mode_reads_all_lines():
    driver = FileDriver(FIXTURES / "sample.log", mode="batch")
    lines = asyncio.run(_collect(driver))
    assert len(lines) == 16
    assert "system tick 1234" in lines[0]


def test_stream_mode_reads_all_lines():
    driver = FileDriver(FIXTURES / "sample.log", mode="stream", speed_factor=0.0)
    lines = asyncio.run(_collect(driver))
    assert len(lines) == 16


def test_batch_mode_preserves_order():
    driver = FileDriver(FIXTURES / "sample.log", mode="batch")
    lines = asyncio.run(_collect(driver))
    assert "system tick 1234" in lines[0]
    assert "system tick 2345" in lines[-1]


async def _collect(driver: FileDriver) -> list[str]:
    result = []
    async for line in driver.read_lines():
        result.append(line)
    return result
