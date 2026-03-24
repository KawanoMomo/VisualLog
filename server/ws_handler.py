from typing import AsyncIterator
from server.models import MappingConfig
from server.parser import LogParser
from server.drivers.base import InputDriver


async def process_log_stream(
    parser: LogParser, driver: InputDriver
) -> AsyncIterator[dict]:
    config = parser._config

    yield {
        "type": "init",
        "swc_components": [c.model_dump() for c in config.swc_components],
        "groups": list({m.group for m in config.mappings}),
    }

    line_no = 0
    async for raw_line in driver.read_lines():
        line_no += 1
        result = parser.parse_line(raw_line, line_no)

        yield {
            "type": "log_line",
            **result.log_line.model_dump(),
        }

        for ev in result.seq_events:
            yield {
                "type": "seq_event",
                **ev.model_dump(),
            }

        for ann in result.annotations:
            yield {
                "type": "annotation",
                **ann.model_dump(),
            }
