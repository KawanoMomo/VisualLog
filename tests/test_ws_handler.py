import asyncio
from pathlib import Path
from server.config_loader import load_mapping_config
from server.parser import LogParser
from server.drivers.file import FileDriver
from server.ws_handler import process_log_stream

FIXTURES = Path(__file__).parent / "fixtures"


def test_process_log_stream_emits_messages():
    config = load_mapping_config(FIXTURES / "sample_mapping.yaml")
    parser = LogParser(config)
    driver = FileDriver(FIXTURES / "sample.log", mode="batch")
    messages = asyncio.run(_collect_messages(parser, driver))

    types = [m["type"] for m in messages]
    assert "log_line" in types
    assert "seq_event" in types

    log_lines = [m for m in messages if m["type"] == "log_line"]
    assert len(log_lines) == 16

    seq_events = [m for m in messages if m["type"] == "seq_event"]
    assert len(seq_events) == 5


def test_process_log_stream_includes_init():
    config = load_mapping_config(FIXTURES / "sample_mapping.yaml")
    parser = LogParser(config)
    driver = FileDriver(FIXTURES / "sample.log", mode="batch")
    messages = asyncio.run(_collect_messages(parser, driver))

    init_msgs = [m for m in messages if m["type"] == "init"]
    assert len(init_msgs) == 1
    assert len(init_msgs[0]["swc_components"]) == 4


async def _collect_messages(parser, driver) -> list[dict]:
    messages = []
    async for msg in process_log_stream(parser, driver):
        messages.append(msg)
    return messages
