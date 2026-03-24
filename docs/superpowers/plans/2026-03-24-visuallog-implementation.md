# VisualLog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a web app that visualizes AUTOSAR UART logs as real-time sequence diagrams, with an MCP server for mapping generation support.

**Architecture:** Python FastAPI backend serves a Vanilla JS SPA over WebSocket. Log lines are parsed against YAML-defined regex patterns to produce sequence events. A separate MCP server provides tools for GitHub Copilot to assist with mapping file creation.

**Tech Stack:** Python 3.11+, FastAPI, uvicorn, websockets, PyYAML, pyserial, pydantic, pytest / Vanilla JS, SVG / MCP SDK (Python)

**Dev server:** The FastAPI server serves static files from `web/` and auto-reloads on changes. Keep it running throughout development so changes are visible at http://localhost:8765 in real-time.

---

## File Structure

```
visuallog/
├── server/
│   ├── __init__.py
│   ├── main.py              # FastAPI app, static files, WebSocket endpoint
│   ├── models.py            # Pydantic models (MappingConfig, SeqEvent, LogLine, etc.)
│   ├── config_loader.py     # YAML mapping config loading and validation
│   ├── parser.py            # Mapping engine: log line → sequence events
│   ├── drivers/
│   │   ├── __init__.py
│   │   ├── base.py          # InputDriver ABC
│   │   ├── file.py          # FileDriver (batch + stream modes)
│   │   └── uart.py          # UartDriver (pyserial)
│   └── ws_handler.py        # WebSocket session management
├── web/
│   ├── index.html           # SPA shell (3-column layout)
│   ├── css/
│   │   └── style.css        # Dark theme, grid layout
│   └── js/
│       ├── app.js           # Entry point, WebSocket client, state management
│       ├── sequence.js      # SVG sequence diagram renderer
│       ├── log-view.js      # Log panel renderer
│       └── filter.js        # Filter panel (search, groups, presets, export/import)
├── mcp/
│   ├── __init__.py
│   ├── server.py            # MCP server entry point
│   └── tools.py             # All 4 MCP tools in one file
├── tests/
│   ├── __init__.py
│   ├── fixtures/
│   │   ├── sample.log
│   │   └── sample_mapping.yaml
│   ├── test_models.py
│   ├── test_config_loader.py
│   ├── test_parser.py
│   ├── test_file_driver.py
│   └── test_ws_handler.py
├── requirements.txt
└── README.md
```

---

## Task 1: Project Scaffolding + Dev Server

**Files:**
- Create: `requirements.txt`
- Create: `server/__init__.py`, `server/main.py`
- Create: `web/index.html`, `web/css/style.css`
- Create: `tests/__init__.py`

- [ ] **Step 1: Create requirements.txt**

```
fastapi>=0.104.0
uvicorn[standard]>=0.24.0
websockets>=12.0
pyyaml>=6.0
pydantic>=2.5.0
pyserial>=3.5
pytest>=7.4.0
pytest-asyncio>=0.23.0
httpx>=0.25.0
```

- [ ] **Step 2: Create minimal FastAPI server that serves static files**

Create `server/__init__.py` (empty) and `server/main.py`:

```python
from pathlib import Path
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

app = FastAPI(title="VisualLog")

web_dir = Path(__file__).parent.parent / "web"
app.mount("/", StaticFiles(directory=str(web_dir), html=True), name="static")
```

- [ ] **Step 3: Create placeholder HTML shell**

Create `web/index.html`:

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <title>VisualLog</title>
  <link rel="stylesheet" href="/css/style.css">
</head>
<body>
  <div id="app">
    <header class="header">
      <span class="logo">VisualLog</span>
    </header>
    <main class="main">
      <aside class="sidebar" id="filter-panel">Filter Panel</aside>
      <section class="log-panel" id="log-panel">Log Panel</section>
      <section class="sequence-panel" id="sequence-panel">Sequence Diagram</section>
    </main>
  </div>
  <script type="module" src="/js/app.js"></script>
</body>
</html>
```

Create `web/css/style.css`:

```css
* { margin: 0; padding: 0; box-sizing: border-box; }
body { background: #1a1a2e; color: #e0e0e0; font-family: 'Segoe UI', sans-serif; overflow: hidden; }

#app {
  display: grid;
  grid-template-rows: 48px 1fr;
  height: 100vh;
}

.header {
  background: #16213e;
  display: flex;
  align-items: center;
  padding: 0 16px;
  border-bottom: 1px solid #333;
}
.logo { font-weight: 700; font-size: 16px; color: #4A90D9; }

.main {
  display: grid;
  grid-template-columns: 260px 1fr 1fr;
  gap: 1px;
  background: #2a2a4a;
  overflow: hidden;
}

.sidebar { background: #16213e; padding: 12px; overflow-y: auto; }
.log-panel { background: #0d1117; overflow-y: auto; border-right: 1px solid #333; }
.sequence-panel { background: #1a1a2e; overflow: auto; }
```

Create `web/js/app.js` (empty placeholder):

```javascript
// VisualLog - main entry point
console.log('VisualLog loaded');
```

- [ ] **Step 4: Create tests/__init__.py (empty)**

- [ ] **Step 5: Install dependencies and start dev server**

Run: `pip install -r requirements.txt`
Run: `uvicorn server.main:app --reload --port 8765`
Open http://localhost:8765 — should show 3-column dark layout with placeholder text.

- [ ] **Step 6: Commit**

```bash
git add requirements.txt server/__init__.py server/main.py web/ tests/__init__.py
git commit -m "feat: project scaffolding with FastAPI dev server and HTML shell"
```

---

## Task 2: Data Models + Sample Fixtures

**Files:**
- Create: `server/models.py`
- Create: `tests/test_models.py`
- Create: `tests/fixtures/sample.log`
- Create: `tests/fixtures/sample_mapping.yaml`
- Create: `tests/__init__.py`, `tests/fixtures/__init__.py` (if not exist)

- [ ] **Step 1: Write test for data models**

Create `tests/test_models.py`:

```python
from server.models import (
    SwcComponent, MappingRule, AnnotationRule,
    MappingConfig, SeqEvent, LogLine, Annotation,
)


def test_swc_component_creation():
    swc = SwcComponent(name="SWC_Sensor", color="#4A90D9", group="Sensor Group")
    assert swc.name == "SWC_Sensor"
    assert swc.color == "#4A90D9"
    assert swc.group == "Sensor Group"


def test_mapping_rule_creation():
    rule = MappingRule(
        pattern="sensor data sent",
        from_swc="SWC_Sensor",
        to_swc="SWC_Control",
        event="Rte_Send_SensorData",
        group="sensor",
    )
    assert rule.pattern == "sensor data sent"
    assert rule.from_swc == "SWC_Sensor"


def test_annotation_rule_creation():
    rule = AnnotationRule(
        pattern="entering (.+) state",
        target="SWC_Sensor",
        type="state_change",
        label="$1",
    )
    assert rule.type == "state_change"


def test_mapping_config_creation():
    config = MappingConfig(
        timestamp_pattern=r"\[(\d{2}:\d{2}\.\d{3})\]",
        swc_components=[
            SwcComponent(name="SWC_Sensor", color="#4A90D9", group="Sensor"),
        ],
        mappings=[
            MappingRule(
                pattern="sensor data sent",
                from_swc="SWC_Sensor",
                to_swc="SWC_Control",
                event="Rte_Send_SensorData",
                group="sensor",
            ),
        ],
        annotations=[],
    )
    assert len(config.swc_components) == 1
    assert len(config.mappings) == 1


def test_seq_event_creation():
    event = SeqEvent(
        from_swc="SWC_Sensor",
        to_swc="SWC_Control",
        event="Rte_Send_SensorData",
        timestamp="00:01.234",
        log_line=2,
        group="sensor",
    )
    assert event.from_swc == "SWC_Sensor"
    assert event.log_line == 2


def test_log_line_creation():
    line = LogLine(
        line_no=1,
        timestamp="00:01.234",
        text="sensor data sent to control",
        matched=True,
    )
    assert line.matched is True


def test_annotation_creation():
    ann = Annotation(
        target="SWC_Sensor",
        ann_type="state_change",
        label="Running",
        timestamp="00:01.500",
        log_line=5,
    )
    assert ann.ann_type == "state_change"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_models.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'server.models'`

- [ ] **Step 3: Implement data models**

Create `server/models.py`:

```python
from pydantic import BaseModel, Field


class SwcComponent(BaseModel):
    name: str
    color: str = "#888888"
    group: str = "Default"


class MappingRule(BaseModel):
    pattern: str
    from_swc: str = Field(alias="from_swc")
    to_swc: str = Field(alias="to_swc")
    event: str
    group: str = "default"

    model_config = {"populate_by_name": True}


class AnnotationRule(BaseModel):
    pattern: str
    target: str
    type: str
    label: str = ""
    style: str = "info"


class MappingConfig(BaseModel):
    timestamp_pattern: str = r"\[(\d{2}:\d{2}\.\d{3})\]"
    swc_components: list[SwcComponent] = []
    mappings: list[MappingRule] = []
    annotations: list[AnnotationRule] = []


class SeqEvent(BaseModel):
    from_swc: str
    to_swc: str
    event: str
    timestamp: str
    log_line: int
    group: str = "default"


class LogLine(BaseModel):
    line_no: int
    timestamp: str = ""
    text: str
    matched: bool = False


class Annotation(BaseModel):
    target: str
    ann_type: str
    label: str
    timestamp: str
    log_line: int
    style: str = "info"
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_models.py -v`
Expected: All 7 tests PASS

- [ ] **Step 5: Create sample fixtures**

Create `tests/fixtures/sample.log`:

```
[00:01.230] system tick 1234
[00:01.234] sensor data sent to control
[00:01.240] ADC conversion complete ch=3
[00:01.300] CAN frame 0x123 received
[00:01.420] control: processing sensor input
[00:01.456] safety check requested
[00:01.500] PWM duty updated: 75%
[00:01.650] safety: checking constraints
[00:01.789] safety ack to control
[00:02.010] watchdog refresh
[00:02.012] sensor data sent to control
[00:02.100] ERROR: sensor timeout ch=5
[00:02.200] recovery: re-init ch=5
[00:02.310] control: processing sensor input
[00:02.345] safety check requested
[00:02.400] system tick 2345
```

Create `tests/fixtures/sample_mapping.yaml`:

```yaml
timestamp_pattern: "\\[(\\d{2}:\\d{2}\\.\\d{3})\\]"

swc_components:
  - name: SWC_SensorMain
    color: "#4A90D9"
    group: Sensor Group
  - name: SWC_ControlMain
    color: "#E67E22"
    group: Control Group
  - name: SWC_ControlSafety
    color: "#D4722A"
    group: Control Group
  - name: SWC_Diag
    color: "#9B59B6"
    group: Diagnostic Group

mappings:
  - pattern: "sensor data sent to control"
    from_swc: SWC_SensorMain
    to_swc: SWC_ControlMain
    event: Rte_Send_SensorData
    group: sensor

  - pattern: "safety check requested"
    from_swc: SWC_ControlMain
    to_swc: SWC_ControlSafety
    event: Rte_Send_SafetyCheck
    group: control

  - pattern: "safety ack to control"
    from_swc: SWC_ControlSafety
    to_swc: SWC_ControlMain
    event: Rte_Send_SafetyAck
    group: control

annotations:
  - pattern: "ERROR: (.+)"
    target: auto
    type: note
    label: "$1"
    style: error
```

- [ ] **Step 6: Commit**

```bash
git add server/models.py tests/test_models.py tests/fixtures/
git commit -m "feat: add pydantic data models and sample test fixtures"
```

---

## Task 3: Mapping Config Loader

**Files:**
- Create: `server/config_loader.py`
- Create: `tests/test_config_loader.py`

- [ ] **Step 1: Write test for YAML config loading**

Create `tests/test_config_loader.py`:

```python
from pathlib import Path
from server.config_loader import load_mapping_config
from server.models import MappingConfig

FIXTURES = Path(__file__).parent / "fixtures"


def test_load_sample_mapping():
    config = load_mapping_config(FIXTURES / "sample_mapping.yaml")
    assert isinstance(config, MappingConfig)
    assert config.timestamp_pattern == "\\[(\\d{2}:\\d{2}\\.\\d{3})\\]"
    assert len(config.swc_components) == 4
    assert len(config.mappings) == 3
    assert len(config.annotations) == 1


def test_swc_components_parsed():
    config = load_mapping_config(FIXTURES / "sample_mapping.yaml")
    names = [s.name for s in config.swc_components]
    assert "SWC_SensorMain" in names
    assert "SWC_ControlMain" in names


def test_mapping_rules_parsed():
    config = load_mapping_config(FIXTURES / "sample_mapping.yaml")
    rule = config.mappings[0]
    assert rule.pattern == "sensor data sent to control"
    assert rule.from_swc == "SWC_SensorMain"
    assert rule.to_swc == "SWC_ControlMain"
    assert rule.event == "Rte_Send_SensorData"
    assert rule.group == "sensor"


def test_annotation_rules_parsed():
    config = load_mapping_config(FIXTURES / "sample_mapping.yaml")
    ann = config.annotations[0]
    assert ann.pattern == "ERROR: (.+)"
    assert ann.type == "note"
    assert ann.style == "error"


def test_load_nonexistent_file_raises():
    import pytest
    with pytest.raises(FileNotFoundError):
        load_mapping_config(Path("nonexistent.yaml"))
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_config_loader.py -v`
Expected: FAIL — `ModuleNotFoundError`

- [ ] **Step 3: Implement config loader**

Create `server/config_loader.py`:

```python
from pathlib import Path
import yaml
from server.models import (
    MappingConfig, SwcComponent, MappingRule, AnnotationRule,
)


def load_mapping_config(path: Path) -> MappingConfig:
    if not path.exists():
        raise FileNotFoundError(f"Mapping config not found: {path}")

    with open(path, "r", encoding="utf-8") as f:
        raw = yaml.safe_load(f)

    return MappingConfig(
        timestamp_pattern=raw.get("timestamp_pattern", r"\[(\d{2}:\d{2}\.\d{3})\]"),
        swc_components=[
            SwcComponent(**c) for c in raw.get("swc_components", [])
        ],
        mappings=[
            MappingRule(**m) for m in raw.get("mappings", [])
        ],
        annotations=[
            AnnotationRule(**a) for a in raw.get("annotations", [])
        ],
    )
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_config_loader.py -v`
Expected: All 5 tests PASS

- [ ] **Step 5: Commit**

```bash
git add server/config_loader.py tests/test_config_loader.py
git commit -m "feat: add YAML mapping config loader"
```

---

## Task 4: Log Parser Engine

**Files:**
- Create: `server/parser.py`
- Create: `tests/test_parser.py`

- [ ] **Step 1: Write tests for log parser**

Create `tests/test_parser.py`:

```python
from pathlib import Path
from server.config_loader import load_mapping_config
from server.parser import LogParser

FIXTURES = Path(__file__).parent / "fixtures"


def make_parser():
    config = load_mapping_config(FIXTURES / "sample_mapping.yaml")
    return LogParser(config)


def test_extract_timestamp():
    parser = make_parser()
    ts = parser.extract_timestamp("[00:01.234] hello")
    assert ts == "00:01.234"


def test_extract_timestamp_no_match():
    parser = make_parser()
    ts = parser.extract_timestamp("no timestamp here")
    assert ts == ""


def test_parse_matching_line():
    parser = make_parser()
    result = parser.parse_line("[00:01.234] sensor data sent to control", line_no=2)
    assert result.log_line.matched is True
    assert result.log_line.timestamp == "00:01.234"
    assert len(result.seq_events) == 1
    ev = result.seq_events[0]
    assert ev.from_swc == "SWC_SensorMain"
    assert ev.to_swc == "SWC_ControlMain"
    assert ev.event == "Rte_Send_SensorData"
    assert ev.log_line == 2


def test_parse_non_matching_line():
    parser = make_parser()
    result = parser.parse_line("[00:01.230] system tick 1234", line_no=1)
    assert result.log_line.matched is False
    assert len(result.seq_events) == 0
    assert len(result.annotations) == 0


def test_parse_annotation():
    parser = make_parser()
    result = parser.parse_line("[00:02.100] ERROR: sensor timeout ch=5", line_no=12)
    assert len(result.annotations) == 1
    ann = result.annotations[0]
    assert ann.ann_type == "note"
    assert ann.label == "sensor timeout ch=5"
    assert ann.style == "error"


def test_parse_full_log_file():
    parser = make_parser()
    log_path = FIXTURES / "sample.log"
    lines = log_path.read_text(encoding="utf-8").splitlines()
    matched_count = 0
    for i, line in enumerate(lines, start=1):
        result = parser.parse_line(line, line_no=i)
        if result.log_line.matched:
            matched_count += 1
    assert matched_count == 5  # 3 mapping matches (sensor x2, safety check x2, safety ack x1)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_parser.py -v`
Expected: FAIL — `ModuleNotFoundError`

- [ ] **Step 3: Implement log parser**

Create `server/parser.py`:

```python
import re
from dataclasses import dataclass, field
from server.models import (
    MappingConfig, SeqEvent, LogLine, Annotation,
)


@dataclass
class ParseResult:
    log_line: LogLine
    seq_events: list[SeqEvent] = field(default_factory=list)
    annotations: list[Annotation] = field(default_factory=list)


class LogParser:
    def __init__(self, config: MappingConfig):
        self._config = config
        self._ts_re = re.compile(config.timestamp_pattern)
        self._mapping_rules = [
            (re.compile(m.pattern), m) for m in config.mappings
        ]
        self._annotation_rules = [
            (re.compile(a.pattern), a) for a in config.annotations
        ]

    def extract_timestamp(self, text: str) -> str:
        m = self._ts_re.search(text)
        return m.group(1) if m else ""

    def parse_line(self, text: str, line_no: int) -> ParseResult:
        timestamp = self.extract_timestamp(text)
        seq_events: list[SeqEvent] = []
        annotations: list[Annotation] = []
        matched = False

        for pattern, rule in self._mapping_rules:
            if pattern.search(text):
                matched = True
                seq_events.append(SeqEvent(
                    from_swc=rule.from_swc,
                    to_swc=rule.to_swc,
                    event=rule.event,
                    timestamp=timestamp,
                    log_line=line_no,
                    group=rule.group,
                ))

        for pattern, rule in self._annotation_rules:
            m = pattern.search(text)
            if m:
                label = rule.label
                for i, group_val in enumerate(m.groups(), start=1):
                    label = label.replace(f"${i}", group_val or "")
                annotations.append(Annotation(
                    target=rule.target,
                    ann_type=rule.type,
                    label=label,
                    timestamp=timestamp,
                    log_line=line_no,
                    style=rule.style,
                ))

        log_line = LogLine(
            line_no=line_no,
            timestamp=timestamp,
            text=text,
            matched=matched,
        )
        return ParseResult(
            log_line=log_line,
            seq_events=seq_events,
            annotations=annotations,
        )
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_parser.py -v`
Expected: All 6 tests PASS

- [ ] **Step 5: Commit**

```bash
git add server/parser.py tests/test_parser.py
git commit -m "feat: add log parser engine with regex pattern matching"
```

---

## Task 5: File Driver (Batch + Stream)

**Files:**
- Create: `server/drivers/__init__.py`, `server/drivers/base.py`, `server/drivers/file.py`
- Create: `tests/test_file_driver.py`

- [ ] **Step 1: Write tests for file driver**

Create `tests/test_file_driver.py`:

```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_file_driver.py -v`
Expected: FAIL — `ModuleNotFoundError`

- [ ] **Step 3: Implement base driver and file driver**

Create `server/drivers/__init__.py` (empty).

Create `server/drivers/base.py`:

```python
from abc import ABC, abstractmethod
from typing import AsyncIterator


class InputDriver(ABC):
    @abstractmethod
    async def read_lines(self) -> AsyncIterator[str]:
        yield ""  # type hint for async generator
```

Create `server/drivers/file.py`:

```python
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
        ts = m.group(1)  # e.g. "00:01.234"
        parts = ts.split(":")
        minutes = float(parts[0])
        seconds = float(parts[1])
        return minutes * 60000 + seconds * 1000
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_file_driver.py -v`
Expected: All 3 tests PASS

- [ ] **Step 5: Commit**

```bash
git add server/drivers/ tests/test_file_driver.py
git commit -m "feat: add FileDriver with batch and stream modes"
```

---

## Task 6: FastAPI WebSocket Integration

**Files:**
- Modify: `server/main.py`
- Create: `server/ws_handler.py`
- Create: `tests/test_ws_handler.py`

- [ ] **Step 1: Write test for WebSocket handler**

Create `tests/test_ws_handler.py`:

```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_ws_handler.py -v`
Expected: FAIL — `ModuleNotFoundError`

- [ ] **Step 3: Implement ws_handler**

Create `server/ws_handler.py`:

```python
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_ws_handler.py -v`
Expected: All 2 tests PASS

- [ ] **Step 5: Update main.py with WebSocket endpoint and REST APIs**

Update `server/main.py`:

```python
from pathlib import Path
import json
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from fastapi.staticfiles import StaticFiles
from server.config_loader import load_mapping_config
from server.parser import LogParser
from server.drivers.file import FileDriver
from server.ws_handler import process_log_stream

app = FastAPI(title="VisualLog")

BASE_DIR = Path(__file__).parent.parent
DEFAULT_MAPPING = BASE_DIR / "mapping.yaml"


@app.websocket("/ws")
async def websocket_endpoint(
    ws: WebSocket,
    file: str = Query(default=""),
    mode: str = Query(default="batch"),
    mapping: str = Query(default=""),
    speed: float = Query(default=1.0),
):
    await ws.accept()
    try:
        mapping_path = Path(mapping) if mapping else DEFAULT_MAPPING
        config = load_mapping_config(mapping_path)
        parser = LogParser(config)

        driver = FileDriver(
            Path(file), mode=mode, speed_factor=speed,
            timestamp_pattern=config.timestamp_pattern,
        )

        async for msg in process_log_stream(parser, driver):
            await ws.send_text(json.dumps(msg))
    except WebSocketDisconnect:
        pass
    except Exception as e:
        await ws.send_text(json.dumps({"type": "error", "message": str(e)}))
        await ws.close()


web_dir = BASE_DIR / "web"
app.mount("/", StaticFiles(directory=str(web_dir), html=True), name="static")
```

- [ ] **Step 6: Run all tests**

Run: `pytest tests/ -v`
Expected: All tests PASS

- [ ] **Step 7: Verify dev server with sample data**

Run: `uvicorn server.main:app --reload --port 8765`
Verify http://localhost:8765 still shows the HTML shell.
Copy `tests/fixtures/sample_mapping.yaml` to `mapping.yaml` in project root for manual testing later.

- [ ] **Step 8: Commit**

```bash
git add server/ws_handler.py server/main.py tests/test_ws_handler.py
git commit -m "feat: add WebSocket handler and FastAPI endpoint"
```

---

## Task 7: Frontend — Log Panel

**Files:**
- Modify: `web/index.html`
- Modify: `web/css/style.css`
- Modify: `web/js/app.js`
- Create: `web/js/log-view.js`

- [ ] **Step 1: Implement app.js WebSocket client and state management**

Update `web/js/app.js`:

```javascript
// VisualLog - main entry point and state
const state = {
  ws: null,
  swcComponents: [],
  groups: [],
  logLines: [],
  seqEvents: [],
  annotations: [],
  filter: { swcVisible: new Set(), groupsVisible: new Set() },
  selectedLogLine: null,
  selectedSeqEvent: null,
  detailMode: false,
};

export function getState() { return state; }

export function connectWS(params = {}) {
  const url = new URL('/ws', window.location.href.replace('http', 'ws'));
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  state.ws = new WebSocket(url.toString());
  state.ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    handleMessage(msg);
  };
  state.ws.onopen = () => updateConnectionStatus(true);
  state.ws.onclose = () => updateConnectionStatus(false);
}

function handleMessage(msg) {
  switch (msg.type) {
    case 'init':
      state.swcComponents = msg.swc_components;
      state.groups = msg.groups;
      state.filter.swcVisible = new Set(msg.swc_components.map(c => c.name));
      state.filter.groupsVisible = new Set(msg.groups);
      document.dispatchEvent(new CustomEvent('vl:init', { detail: msg }));
      break;
    case 'log_line':
      state.logLines.push(msg);
      document.dispatchEvent(new CustomEvent('vl:log_line', { detail: msg }));
      break;
    case 'seq_event':
      state.seqEvents.push(msg);
      document.dispatchEvent(new CustomEvent('vl:seq_event', { detail: msg }));
      break;
    case 'annotation':
      state.annotations.push(msg);
      document.dispatchEvent(new CustomEvent('vl:annotation', { detail: msg }));
      break;
    case 'error':
      console.error('Server error:', msg.message);
      break;
  }
}

function updateConnectionStatus(connected) {
  const el = document.getElementById('conn-status');
  if (el) {
    el.textContent = connected ? '● Connected' : '○ Disconnected';
    el.className = 'btn ' + (connected ? 'active' : '');
  }
}

// Expose for other modules
window.VL = { getState, connectWS };
```

- [ ] **Step 2: Implement log-view.js**

Create `web/js/log-view.js`:

```javascript
// VisualLog - Log panel renderer
const logContent = document.getElementById('log-content');

export function initLogView() {
  document.addEventListener('vl:log_line', (e) => {
    appendLogLine(e.detail);
  });

  document.addEventListener('vl:init', () => {
    logContent.innerHTML = '';
  });
}

function appendLogLine(msg) {
  const div = document.createElement('div');
  div.className = 'log-line' + (msg.matched ? ' linked' : '');
  div.dataset.lineNo = msg.line_no;

  div.innerHTML = `
    <span class="ln">${msg.line_no}</span>
    <span class="ts">${msg.timestamp ? '[' + msg.timestamp + ']' : ''}</span>
    <span class="msg">${escapeHtml(msg.text)}</span>
    ${msg.matched ? '<span class="match-tag">●</span>' : ''}
  `;

  div.addEventListener('click', () => {
    document.querySelectorAll('.log-line.selected').forEach(el => el.classList.remove('selected'));
    div.classList.add('selected');
    document.dispatchEvent(new CustomEvent('vl:select_log', { detail: { lineNo: msg.line_no } }));
  });

  logContent.appendChild(div);
  logContent.scrollTop = logContent.scrollHeight;
}

export function highlightLogLine(lineNo) {
  document.querySelectorAll('.log-line.selected').forEach(el => el.classList.remove('selected'));
  const target = logContent.querySelector(`[data-line-no="${lineNo}"]`);
  if (target) {
    target.classList.add('selected');
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
```

- [ ] **Step 3: Update index.html with full header and log panel structure**

Update `web/index.html`:

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <title>VisualLog</title>
  <link rel="stylesheet" href="/css/style.css">
</head>
<body>
  <div id="app">
    <header class="header">
      <span class="logo">VisualLog</span>
      <span class="source-label">Source:</span>
      <span class="source-value" id="source-display">No file loaded</span>
      <div class="controls">
        <div class="toggle-group">
          <button class="btn active" id="btn-basic">Basic</button>
          <button class="btn" id="btn-detail">Detail</button>
        </div>
        <div class="toggle-group">
          <button class="btn" id="btn-batch">Batch</button>
          <button class="btn active" id="btn-stream">Stream</button>
        </div>
        <button class="btn" id="conn-status">○ Disconnected</button>
      </div>
    </header>
    <main class="main">
      <aside class="sidebar" id="filter-panel">
        <div class="panel-header"><span class="title">Filters</span></div>
      </aside>
      <section class="log-panel">
        <div class="panel-header">
          <span class="title">Raw Log</span>
          <span class="log-stats" id="log-stats"></span>
        </div>
        <div class="log-content" id="log-content"></div>
      </section>
      <section class="sequence-panel">
        <div class="panel-header">
          <span class="title">Sequence Diagram</span>
          <span id="seq-stats"></span>
          <span class="live-indicator" id="live-indicator">● Live</span>
        </div>
        <div class="sequence-content" id="sequence-content"></div>
      </section>
    </main>
  </div>
  <script type="module">
    import { initLogView } from '/js/log-view.js';
    initLogView();
  </script>
</body>
</html>
```

- [ ] **Step 4: Update style.css with log panel styles**

Append to `web/css/style.css`:

```css
/* Header controls */
.header { gap: 12px; }
.source-label { font-size: 12px; color: #888; }
.source-value { font-size: 12px; color: #4A90D9; }
.controls { display: flex; gap: 8px; margin-left: auto; align-items: center; }
.btn { padding: 4px 12px; border-radius: 4px; border: 1px solid #555; background: #1a1a2e; color: #ccc; font-size: 12px; cursor: pointer; }
.btn.active { background: #27AE60; color: #fff; border-color: #27AE60; }
.toggle-group { display: flex; gap: 2px; background: #111; border-radius: 4px; padding: 2px; }
.toggle-group .btn { border: none; border-radius: 3px; }
.toggle-group .btn.active { background: #4A90D9; }

/* Panel headers */
.panel-header { padding: 6px 12px; background: #16213e; font-size: 11px; color: #888; border-bottom: 1px solid #2a2a4a; display: flex; align-items: center; gap: 8px; }
.panel-header .title { font-weight: 600; color: #ccc; }

/* Log panel */
.log-panel { display: flex; flex-direction: column; }
.log-content { flex: 1; overflow-y: auto; padding: 4px 0; font-family: 'Consolas', 'Courier New', monospace; font-size: 11.5px; line-height: 1.7; }
.log-line { display: flex; gap: 0; padding: 0 12px; cursor: pointer; border-right: 3px solid transparent; }
.log-line:hover { background: rgba(255,255,255,0.03); }
.log-line.linked { border-right-color: #4A90D9; background: rgba(74,144,217,0.05); }
.log-line.selected { background: rgba(74,144,217,0.15); border-right-color: #E67E22; }
.log-line .ln { color: #444; min-width: 32px; text-align: right; padding-right: 8px; user-select: none; }
.log-line .ts { color: #666; min-width: 82px; }
.log-line .msg { color: #888; white-space: pre; }
.log-line.linked .msg { color: #ccc; }
.log-line .match-tag { color: #4A90D9; margin-left: 8px; font-size: 10px; }

/* Sequence panel */
.sequence-panel { display: flex; flex-direction: column; }
.sequence-content { flex: 1; overflow: auto; }
.live-indicator { margin-left: auto; color: #27AE60; font-size: 11px; }

/* Sidebar */
.sidebar { display: flex; flex-direction: column; }
```

- [ ] **Step 5: Verify in browser**

Run: `uvicorn server.main:app --reload --port 8765`
Open http://localhost:8765 — should show the 3-column layout with styled header, empty log panel, empty sequence area.

- [ ] **Step 6: Commit**

```bash
git add web/
git commit -m "feat: add log panel renderer and WebSocket client"
```

---

## Task 8: Frontend — Sequence Diagram (SVG)

**Files:**
- Create: `web/js/sequence.js`
- Modify: `web/index.html` (add import)

- [ ] **Step 1: Implement sequence.js SVG renderer**

Create `web/js/sequence.js`:

```javascript
// VisualLog - SVG sequence diagram renderer
const SVG_NS = 'http://www.w3.org/2000/svg';
const LIFELINE_WIDTH = 130;
const LIFELINE_GAP = 20;
const HEADER_HEIGHT = 40;
const MSG_HEIGHT = 60;
const MARGIN_LEFT = 70;  // space for timestamps

let svgEl = null;
let lifelines = [];  // { name, color, x }
let messageCount = 0;
let svgHeight = HEADER_HEIGHT + 20;

export function initSequence() {
  const container = document.getElementById('sequence-content');
  svgEl = document.createElementNS(SVG_NS, 'svg');
  svgEl.setAttribute('width', '100%');
  svgEl.style.minHeight = '100%';
  container.appendChild(svgEl);

  document.addEventListener('vl:init', (e) => {
    resetDiagram(e.detail.swc_components);
  });

  document.addEventListener('vl:seq_event', (e) => {
    addMessage(e.detail);
  });

  document.addEventListener('vl:select_log', (e) => {
    highlightMessage(e.detail.lineNo);
  });
}

function resetDiagram(swcComponents) {
  svgEl.innerHTML = '';
  lifelines = [];
  messageCount = 0;
  svgHeight = HEADER_HEIGHT + 20;

  swcComponents.forEach((swc, i) => {
    const x = MARGIN_LEFT + i * (LIFELINE_WIDTH + LIFELINE_GAP) + LIFELINE_WIDTH / 2;
    lifelines.push({ name: swc.name, color: swc.color, x });
  });

  updateViewBox();
  drawHeaders();
  drawLifelines();
}

function drawHeaders() {
  lifelines.forEach(ll => {
    const rect = createSVG('rect', {
      x: ll.x - LIFELINE_WIDTH / 2 + 5, y: 5,
      width: LIFELINE_WIDTH - 10, height: 30, rx: 4,
      fill: ll.color, opacity: 0.9,
    });
    svgEl.appendChild(rect);

    const text = createSVG('text', {
      x: ll.x, y: 25,
      'text-anchor': 'middle', fill: '#fff',
      'font-size': '11', 'font-weight': '600',
      'font-family': "'Segoe UI', sans-serif",
    });
    text.textContent = ll.name.length > 16 ? ll.name.slice(0, 14) + '…' : ll.name;
    svgEl.appendChild(text);
  });
}

function drawLifelines() {
  lifelines.forEach(ll => {
    const line = createSVG('line', {
      x1: ll.x, y1: HEADER_HEIGHT, x2: ll.x, y2: 99999,
      stroke: ll.color, 'stroke-width': 1.5,
      'stroke-dasharray': '6,4', opacity: 0.4,
      class: 'lifeline',
      'data-swc': ll.name,
    });
    svgEl.appendChild(line);
  });
}

function addMessage(ev) {
  const fromLL = lifelines.find(l => l.name === ev.from_swc);
  const toLL = lifelines.find(l => l.name === ev.to_swc);
  if (!fromLL || !toLL) return;

  messageCount++;
  const y = HEADER_HEIGHT + messageCount * MSG_HEIGHT;
  svgHeight = y + MSG_HEIGHT;
  updateViewBox();

  // Group for click handling
  const g = createSVG('g', {
    class: 'seq-msg',
    'data-line-no': ev.log_line,
    cursor: 'pointer',
  });

  // Timestamp
  const tsText = createSVG('text', {
    x: 4, y: y + 4,
    fill: '#555', 'font-size': '9',
    'font-family': "Consolas, monospace",
  });
  tsText.textContent = ev.timestamp;
  g.appendChild(tsText);

  // Arrow line
  const x1 = fromLL.x;
  const x2 = toLL.x;
  const arrowDir = x2 > x1 ? 1 : -1;

  const line = createSVG('line', {
    x1, y1: y, x2: x2 - arrowDir * 7, y2: y,
    stroke: fromLL.color, 'stroke-width': 1.5,
  });
  g.appendChild(line);

  // Arrowhead
  const tip = x2 - arrowDir * 7;
  const poly = createSVG('polygon', {
    points: `${x2},${y} ${tip},${y - 4} ${tip},${y + 4}`,
    fill: fromLL.color,
  });
  g.appendChild(poly);

  // Label
  const labelX = (x1 + x2) / 2;
  const label = createSVG('text', {
    x: labelX, y: y - 8,
    'text-anchor': 'middle', fill: '#aaa', 'font-size': '10',
    'font-family': "'Segoe UI', sans-serif",
  });
  label.textContent = ev.event;
  g.appendChild(label);

  // Click handler
  g.addEventListener('click', () => {
    clearHighlights();
    g.querySelector('line').setAttribute('stroke-width', '2.5');
    label.setAttribute('fill', '#fff');
    label.setAttribute('font-weight', '600');
    document.dispatchEvent(new CustomEvent('vl:select_seq', { detail: { lineNo: ev.log_line } }));
  });

  svgEl.appendChild(g);

  // Auto-scroll
  const container = document.getElementById('sequence-content');
  container.scrollTop = container.scrollHeight;
}

export function highlightMessage(lineNo) {
  clearHighlights();
  const g = svgEl.querySelector(`.seq-msg[data-line-no="${lineNo}"]`);
  if (g) {
    const line = g.querySelector('line');
    const text = g.querySelectorAll('text')[1];  // label, not timestamp
    if (line) line.setAttribute('stroke-width', '2.5');
    if (text) { text.setAttribute('fill', '#fff'); text.setAttribute('font-weight', '600'); }
    g.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function clearHighlights() {
  svgEl.querySelectorAll('.seq-msg line').forEach(l => l.setAttribute('stroke-width', '1.5'));
  svgEl.querySelectorAll('.seq-msg text').forEach(t => {
    if (t.getAttribute('font-size') === '10') {
      t.setAttribute('fill', '#aaa');
      t.removeAttribute('font-weight');
    }
  });
}

function updateViewBox() {
  const totalWidth = MARGIN_LEFT + lifelines.length * (LIFELINE_WIDTH + LIFELINE_GAP);
  svgEl.setAttribute('viewBox', `0 0 ${totalWidth} ${svgHeight}`);
  svgEl.style.height = svgHeight + 'px';
}

function createSVG(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
}
```

- [ ] **Step 2: Update index.html to import sequence.js and wire up bidirectional events**

Add to the `<script type="module">` block in `web/index.html`:

```javascript
import { initLogView, highlightLogLine } from '/js/log-view.js';
import { initSequence, highlightMessage } from '/js/sequence.js';

initLogView();
initSequence();

// Bidirectional linking
document.addEventListener('vl:select_seq', (e) => {
  highlightLogLine(e.detail.lineNo);
});
```

- [ ] **Step 3: Verify in browser with sample data**

1. Copy `tests/fixtures/sample_mapping.yaml` → `mapping.yaml` (project root)
2. Run: `uvicorn server.main:app --reload --port 8765`
3. Open http://localhost:8765
4. Open browser console, run: `VL.connectWS({file: 'tests/fixtures/sample.log', mode: 'batch'})`
5. Should see log lines populate on the left, sequence diagram arrows on the right
6. Click a log line → sequence message highlights; click sequence message → log line highlights

- [ ] **Step 4: Commit**

```bash
git add web/js/sequence.js web/js/app.js web/js/log-view.js web/index.html web/css/style.css
git commit -m "feat: add SVG sequence diagram renderer with bidirectional linking"
```

---

## Task 9: Frontend — Filter Panel

**Files:**
- Create: `web/js/filter.js`
- Modify: `web/index.html`
- Modify: `web/css/style.css`

- [ ] **Step 1: Implement filter.js**

Create `web/js/filter.js`:

```javascript
// VisualLog - Filter panel (SWC + event groups, search, group collapse, presets)
let swcComponents = [];
let groups = [];
let swcVisible = new Set();
let groupsVisible = new Set();
let presets = loadPresets();
let activePresetName = null;
let activeTab = 'swc';  // 'swc' | 'events'

export function initFilter() {
  document.addEventListener('vl:init', (e) => {
    swcComponents = e.detail.swc_components;
    groups = e.detail.groups;
    swcVisible = new Set(swcComponents.map(c => c.name));
    groupsVisible = new Set(groups);
    render();
  });
}

function render() {
  const panel = document.getElementById('filter-panel');
  panel.innerHTML = `
    <div class="filter-toolbar">
      <button class="icon-btn" title="Select All" onclick="VL_Filter.selectAll()">☑</button>
      <button class="icon-btn" title="Select None" onclick="VL_Filter.selectNone()">☐</button>
      <button class="icon-btn" title="Invert" onclick="VL_Filter.invert()">⇄</button>
      <span style="flex:1"></span>
      <button class="icon-btn highlight" title="Export" onclick="VL_Filter.exportFilter()">↑</button>
      <button class="icon-btn highlight" title="Import" onclick="VL_Filter.importFilter()">↓</button>
    </div>
    <div class="search-box">
      <input class="search-input" placeholder="Search..." oninput="VL_Filter.onSearch(this.value)" />
    </div>
    <div class="preset-bar">
      <span class="preset-label">Preset</span>
      ${Object.keys(presets).map(name =>
        `<button class="preset-chip ${name === activePresetName ? 'active' : ''}" onclick="VL_Filter.loadPreset('${name}')">${name}</button>`
      ).join('')}
      <button class="preset-chip add" onclick="VL_Filter.savePreset()">+ Save</button>
    </div>
    <div class="filter-tabs">
      <button class="filter-tab ${activeTab === 'swc' ? 'active' : ''}" onclick="VL_Filter.setTab('swc')">SWC (${swcVisible.size}/${swcComponents.length})</button>
      <button class="filter-tab ${activeTab === 'events' ? 'active' : ''}" onclick="VL_Filter.setTab('events')">Events (${groupsVisible.size}/${groups.length})</button>
    </div>
    <div class="filter-list">${activeTab === 'swc' ? renderSwcList('') : renderEventList()}</div>
    <div class="filter-status">${swcVisible.size} / ${swcComponents.length} SWCs shown</div>
  `;
}

function renderSwcList(searchTerm) {
  const grouped = {};
  swcComponents.forEach(c => {
    if (searchTerm && !c.name.toLowerCase().includes(searchTerm.toLowerCase())) return;
    if (!grouped[c.group]) grouped[c.group] = [];
    grouped[c.group].push(c);
  });

  return Object.entries(grouped).map(([group, components]) => `
    <div class="filter-group-header" onclick="this.nextElementSibling.classList.toggle('collapsed')">
      <span class="arrow">▼</span> ${group}
      <span class="group-toggle" onclick="event.stopPropagation(); VL_Filter.toggleGroup('${group}')">all/none</span>
    </div>
    <div class="filter-group-items">
      ${components.map(c => `
        <div class="swc-item ${swcVisible.has(c.name) ? '' : 'dim'}" onclick="VL_Filter.toggleSwc('${c.name}')">
          <div class="cb ${swcVisible.has(c.name) ? 'on' : ''}"></div>
          <div class="dot" style="background:${c.color}"></div>
          ${c.name}
          <span class="count">${getSwcEventCount(c.name)}</span>
        </div>
      `).join('')}
    </div>
  `).join('');
}

function renderEventList() {
  return groups.map(g => `
    <div class="swc-item ${groupsVisible.has(g) ? '' : 'dim'}" onclick="VL_Filter.toggleGroup_ev('${g}')">
      <div class="cb ${groupsVisible.has(g) ? 'on' : ''}"></div>
      ${g}
    </div>
  `).join('');
}

function getSwcEventCount(swcName) {
  const events = window.VL.getState().seqEvents;
  return events.filter(e => e.from_swc === swcName || e.to_swc === swcName).length;
}

function emitFilterChange() {
  const state = window.VL.getState();
  state.filter.swcVisible = swcVisible;
  state.filter.groupsVisible = groupsVisible;
  document.dispatchEvent(new CustomEvent('vl:filter_change', {
    detail: { swcVisible: [...swcVisible], groupsVisible: [...groupsVisible] }
  }));
}

// Preset persistence
function loadPresets() {
  try { return JSON.parse(localStorage.getItem('vl_presets') || '{}'); }
  catch { return {}; }
}
function savePresetsToStorage() {
  localStorage.setItem('vl_presets', JSON.stringify(presets));
}

// Public API (accessible via onclick)
window.VL_Filter = {
  selectAll() { swcVisible = new Set(swcComponents.map(c => c.name)); render(); emitFilterChange(); },
  selectNone() { swcVisible.clear(); render(); emitFilterChange(); },
  invert() {
    const newSet = new Set();
    swcComponents.forEach(c => { if (!swcVisible.has(c.name)) newSet.add(c.name); });
    swcVisible = newSet; render(); emitFilterChange();
  },
  toggleSwc(name) {
    swcVisible.has(name) ? swcVisible.delete(name) : swcVisible.add(name);
    activePresetName = null; render(); emitFilterChange();
  },
  toggleGroup(group) {
    const members = swcComponents.filter(c => c.group === group);
    const allVisible = members.every(c => swcVisible.has(c.name));
    members.forEach(c => allVisible ? swcVisible.delete(c.name) : swcVisible.add(c.name));
    render(); emitFilterChange();
  },
  toggleGroup_ev(g) {
    groupsVisible.has(g) ? groupsVisible.delete(g) : groupsVisible.add(g);
    render(); emitFilterChange();
  },
  setTab(tab) { activeTab = tab; render(); },
  onSearch(val) {
    document.querySelector('.filter-list').innerHTML = activeTab === 'swc' ? renderSwcList(val) : renderEventList();
  },
  savePreset() {
    const name = prompt('Preset name:');
    if (!name) return;
    presets[name] = { swc: [...swcVisible], groups: [...groupsVisible] };
    savePresetsToStorage(); activePresetName = name; render();
  },
  loadPreset(name) {
    const p = presets[name];
    if (!p) return;
    swcVisible = new Set(p.swc); groupsVisible = new Set(p.groups);
    activePresetName = name; render(); emitFilterChange();
  },
  exportFilter() {
    const data = JSON.stringify({ swc: [...swcVisible], groups: [...groupsVisible], presets }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'visuallog-filter.json'; a.click();
  },
  importFilter() {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json';
    input.onchange = async () => {
      const text = await input.files[0].text();
      const data = JSON.parse(text);
      if (data.swc) swcVisible = new Set(data.swc);
      if (data.groups) groupsVisible = new Set(data.groups);
      if (data.presets) { Object.assign(presets, data.presets); savePresetsToStorage(); }
      render(); emitFilterChange();
    };
    input.click();
  },
};
```

- [ ] **Step 2: Add filter panel CSS**

Append to `web/css/style.css`:

```css
/* Filter panel */
.filter-toolbar { padding: 8px 10px; border-bottom: 1px solid #2a2a4a; display: flex; gap: 4px; }
.icon-btn { width: 28px; height: 28px; border: 1px solid #444; border-radius: 4px; background: #1a1a2e; color: #aaa; font-size: 13px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.icon-btn:hover { background: #2a2a4a; color: #fff; }
.icon-btn.highlight { border-color: #4A90D9; color: #4A90D9; }
.search-box { padding: 6px 10px; border-bottom: 1px solid #2a2a4a; }
.search-input { width: 100%; padding: 6px 8px; border-radius: 4px; border: 1px solid #444; background: #0d1117; color: #ccc; font-size: 12px; outline: none; }
.search-input::placeholder { color: #555; }
.preset-bar { padding: 6px 10px; border-bottom: 1px solid #2a2a4a; display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
.preset-label { font-size: 10px; color: #666; text-transform: uppercase; letter-spacing: 0.5px; }
.preset-chip { padding: 2px 10px; border-radius: 12px; font-size: 11px; cursor: pointer; border: 1px solid #444; background: #1a1a2e; color: #aaa; }
.preset-chip.active { background: #4A90D9; color: #fff; border-color: #4A90D9; }
.preset-chip.add { border-style: dashed; color: #666; }
.filter-tabs { display: flex; border-bottom: 1px solid #2a2a4a; }
.filter-tab { flex: 1; padding: 8px; text-align: center; font-size: 11px; text-transform: uppercase; color: #666; cursor: pointer; border: none; background: none; border-bottom: 2px solid transparent; }
.filter-tab.active { color: #4A90D9; border-bottom-color: #4A90D9; }
.filter-list { flex: 1; overflow-y: auto; padding: 4px 0; }
.filter-group-header { padding: 4px 12px; font-size: 10px; color: #666; text-transform: uppercase; display: flex; align-items: center; gap: 6px; cursor: pointer; }
.filter-group-header .arrow { font-size: 8px; }
.group-toggle { margin-left: auto; font-size: 10px; color: #4A90D9; cursor: pointer; }
.filter-group-items.collapsed { display: none; }
.swc-item { display: flex; align-items: center; gap: 6px; padding: 3px 12px 3px 20px; cursor: pointer; font-size: 12px; }
.swc-item:hover { background: rgba(255,255,255,0.03); }
.swc-item.dim { opacity: 0.3; }
.cb { width: 12px; height: 12px; border: 1px solid #555; border-radius: 2px; }
.cb.on { background: #4A90D9; border-color: #4A90D9; }
.dot { width: 8px; height: 8px; border-radius: 50%; }
.filter-status { padding: 6px 10px; border-top: 1px solid #2a2a4a; font-size: 10px; color: #666; }
```

- [ ] **Step 3: Import filter in index.html and wire up filter visibility to sequence diagram**

Update the `<script type="module">` block in `web/index.html`:

```javascript
import { initLogView, highlightLogLine } from '/js/log-view.js';
import { initSequence, highlightMessage } from '/js/sequence.js';
import { initFilter } from '/js/filter.js';

initLogView();
initSequence();
initFilter();

document.addEventListener('vl:select_seq', (e) => highlightLogLine(e.detail.lineNo));

document.addEventListener('vl:filter_change', (e) => {
  const { swcVisible, groupsVisible } = e.detail;
  document.querySelectorAll('.seq-msg').forEach(g => {
    // Check visibility based on filter state — read from VL state
    // This will be enhanced when sequence.js adds filter support
  });
});
```

- [ ] **Step 4: Verify in browser**

Open http://localhost:8765, connect with sample data.
- Filter sidebar should show SWC groups with checkboxes
- Clicking toggles visibility
- Search filters the list
- Export downloads JSON, Import loads it

- [ ] **Step 5: Commit**

```bash
git add web/js/filter.js web/css/style.css web/index.html
git commit -m "feat: add filter panel with search, groups, presets, export/import"
```

---

## Task 10: Frontend — Filter Visibility + Detail Mode

**Files:**
- Modify: `web/js/sequence.js`
- Modify: `web/js/log-view.js`
- Modify: `web/js/app.js`
- Modify: `web/index.html`

- [ ] **Step 1: Add filter visibility to sequence.js**

Add to `sequence.js` — a function that hides/shows messages based on filter:

```javascript
export function applyFilter(swcVisible, groupsVisible) {
  svgEl.querySelectorAll('.seq-msg').forEach(g => {
    const from = g.dataset.fromSwc;
    const to = g.dataset.toSwc;
    const group = g.dataset.group;
    const visible = swcVisible.has(from) && swcVisible.has(to) && groupsVisible.has(group);
    g.style.display = visible ? '' : 'none';
  });
}
```

Also update `addMessage()` to store `data-from-swc`, `data-to-swc`, `data-group` attributes on the group element.

- [ ] **Step 2: Add matched-only filter to log-view.js**

Add export function:

```javascript
export function setMatchedFilter(matchedOnly) {
  document.querySelectorAll('.log-line').forEach(el => {
    if (matchedOnly && !el.classList.contains('linked')) {
      el.style.display = 'none';
    } else {
      el.style.display = '';
    }
  });
}
```

- [ ] **Step 3: Wire up Basic/Detail toggle in index.html**

```javascript
document.getElementById('btn-basic').addEventListener('click', () => {
  document.getElementById('btn-basic').classList.add('active');
  document.getElementById('btn-detail').classList.remove('active');
  // Hide annotations in sequence diagram
  document.querySelectorAll('.seq-annotation').forEach(el => el.style.display = 'none');
});

document.getElementById('btn-detail').addEventListener('click', () => {
  document.getElementById('btn-detail').classList.add('active');
  document.getElementById('btn-basic').classList.remove('active');
  document.querySelectorAll('.seq-annotation').forEach(el => el.style.display = '');
});
```

- [ ] **Step 4: Wire up filter_change event to sequence applyFilter**

```javascript
document.addEventListener('vl:filter_change', (e) => {
  const { swcVisible, groupsVisible } = e.detail;
  applyFilter(new Set(swcVisible), new Set(groupsVisible));
});
```

- [ ] **Step 5: Verify in browser**

- Toggle filter checkboxes → sequence messages show/hide
- Basic/Detail toggle works
- Matched Only tab in log panel filters non-matched lines

- [ ] **Step 6: Commit**

```bash
git add web/
git commit -m "feat: add filter visibility control and Basic/Detail mode toggle"
```

---

## Task 11: Connection UI + File Loading

**Files:**
- Modify: `web/index.html`
- Modify: `web/js/app.js`

- [ ] **Step 1: Add connection dialog to index.html**

Add a simple connection bar or modal that lets the user:
- Enter file path (or select file)
- Choose mode (batch/stream)
- Choose speed factor for stream mode
- Select mapping file path
- Click "Connect"

```html
<dialog id="connect-dialog">
  <h3>Connect to Log Source</h3>
  <label>Log file: <input type="text" id="input-file" placeholder="path/to/logfile.log" /></label>
  <label>Mapping: <input type="text" id="input-mapping" value="mapping.yaml" /></label>
  <label>Mode:
    <select id="input-mode">
      <option value="batch">Batch</option>
      <option value="stream">Stream</option>
    </select>
  </label>
  <label>Speed: <input type="number" id="input-speed" value="1.0" step="0.1" min="0" /></label>
  <button onclick="VL.connect()">Connect</button>
</dialog>
```

- [ ] **Step 2: Update app.js with connect() function**

```javascript
window.VL.connect = function() {
  const file = document.getElementById('input-file').value;
  const mapping = document.getElementById('input-mapping').value;
  const mode = document.getElementById('input-mode').value;
  const speed = document.getElementById('input-speed').value;
  connectWS({ file, mapping, mode, speed });
  document.getElementById('connect-dialog').close();
  document.getElementById('source-display').textContent = `${file} (${mode})`;
};
```

- [ ] **Step 3: Add "Open" button to header that shows the dialog**

```html
<button class="btn" onclick="document.getElementById('connect-dialog').showModal()">Open</button>
```

- [ ] **Step 4: Verify end-to-end**

1. Run: `uvicorn server.main:app --reload --port 8765`
2. Open http://localhost:8765
3. Click "Open", enter `tests/fixtures/sample.log`, click Connect
4. Should see full working app: logs, sequence diagram, filters, bidirectional clicks

- [ ] **Step 5: Commit**

```bash
git add web/
git commit -m "feat: add connection dialog for file loading"
```

---

## Task 12: UART Driver

**Files:**
- Create: `server/drivers/uart.py`
- Modify: `server/main.py` (add UART WebSocket endpoint)

- [ ] **Step 1: Implement UART driver**

Create `server/drivers/uart.py`:

```python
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
```

- [ ] **Step 2: Add UART connection option to server/main.py**

Add a `source` query parameter to the WebSocket endpoint. When `source=uart`, use `UartDriver` instead of `FileDriver`:

```python
from server.drivers.uart import UartDriver

# In websocket_endpoint:
if source == "uart":
    driver = UartDriver(port=port, baudrate=int(baudrate))
else:
    driver = FileDriver(...)
```

- [ ] **Step 3: Commit**

```bash
git add server/drivers/uart.py server/main.py
git commit -m "feat: add UART driver with pyserial"
```

---

## Task 13: MCP Server — Scaffold + Tools

**Files:**
- Create: `mcp/__init__.py`, `mcp/server.py`, `mcp/tools.py`

- [ ] **Step 1: Write test for MCP tools**

Create `tests/test_mcp_tools.py`:

```python
from pathlib import Path
from mcp.tools import scan_rte_calls, validate_mapping

FIXTURES = Path(__file__).parent / "fixtures"


def test_validate_mapping_valid():
    issues = validate_mapping(str(FIXTURES / "sample_mapping.yaml"), "")
    format_issues = [i for i in issues if i["category"] == "format"]
    assert len(format_issues) == 0


def test_validate_mapping_nonexistent():
    issues = validate_mapping("nonexistent.yaml", "")
    assert any(i["category"] == "file" for i in issues)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_mcp_tools.py -v`
Expected: FAIL

- [ ] **Step 3: Implement MCP tools**

Create `mcp/__init__.py` (empty).

Create `mcp/tools.py`:

```python
import re
import os
from pathlib import Path
from typing import Any
import yaml


def scan_rte_calls(file_path: str) -> list[dict]:
    """Scan a C source file for Rte_Send/Rte_Receive calls and nearby log statements."""
    path = Path(file_path)
    if not path.exists():
        return [{"error": f"File not found: {file_path}"}]

    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    rte_pattern = re.compile(r'(Rte_(?:Send|Receive|Write|Read)_\w+)\s*\(')
    log_pattern = re.compile(r'(?:printf|LOG_\w+|log_\w+)\s*\(\s*["\'](.+?)["\']')

    results = []
    for i, line in enumerate(lines):
        m = rte_pattern.search(line)
        if m:
            rte_call = m.group(1)
            nearby_logs = []
            for j in range(max(0, i - 5), min(len(lines), i + 6)):
                lm = log_pattern.search(lines[j])
                if lm:
                    nearby_logs.append({"line": j + 1, "text": lm.group(1)})
            results.append({
                "line": i + 1,
                "rte_call": rte_call,
                "source_line": line.strip(),
                "nearby_logs": nearby_logs,
            })
    return results


def suggest_mappings(source_dir: str) -> str:
    """Scan directory for C files, find RTE calls, and suggest mapping YAML."""
    source_path = Path(source_dir)
    if not source_path.exists():
        return f"# Error: directory not found: {source_dir}"

    all_calls = []
    for ext in ("*.c", "*.h"):
        for f in source_path.rglob(ext):
            calls = scan_rte_calls(str(f))
            for c in calls:
                if "error" not in c:
                    c["file"] = str(f.relative_to(source_path))
                    all_calls.append(c)

    mappings = []
    for call in all_calls:
        if call["nearby_logs"]:
            log = call["nearby_logs"][0]
            pattern = re.escape(log["text"]).replace(r"\ ", " ")
            rte_name = call["rte_call"]
            parts = rte_name.split("_")
            from_swc = "SWC_Unknown"
            to_swc = "SWC_Unknown"
            if len(parts) >= 3:
                from_swc = f"SWC_{parts[2]}"
            mappings.append({
                "pattern": pattern,
                "from_swc": from_swc,
                "to_swc": to_swc,
                "event": rte_name,
                "group": "auto",
                "_comment": f"from {call['file']}:{call['line']}",
            })

    yaml_out = yaml.dump({"mappings": mappings}, default_flow_style=False, allow_unicode=True)
    return f"# Auto-generated mapping suggestions\n# Review and adjust before use\n\n{yaml_out}"


def validate_mapping(mapping_path: str, source_dir: str) -> list[dict]:
    """Validate a mapping YAML file for format correctness."""
    issues: list[dict] = []
    path = Path(mapping_path)

    if not path.exists():
        return [{"category": "file", "message": f"File not found: {mapping_path}"}]

    try:
        with open(path, encoding="utf-8") as f:
            raw = yaml.safe_load(f)
    except yaml.YAMLError as e:
        return [{"category": "format", "message": f"YAML parse error: {e}"}]

    if not isinstance(raw, dict):
        return [{"category": "format", "message": "Root must be a mapping"}]

    for i, m in enumerate(raw.get("mappings", [])):
        if "pattern" not in m:
            issues.append({"category": "format", "message": f"mappings[{i}]: missing 'pattern'"})
        if "from_swc" not in m:
            issues.append({"category": "format", "message": f"mappings[{i}]: missing 'from_swc'"})
        if "to_swc" not in m:
            issues.append({"category": "format", "message": f"mappings[{i}]: missing 'to_swc'"})
        if "pattern" in m:
            try:
                re.compile(m["pattern"])
            except re.error as e:
                issues.append({"category": "format", "message": f"mappings[{i}]: invalid regex: {e}"})

    return issues


def list_swc_components(source_dir: str) -> list[dict]:
    """Scan source directory for SWC component definitions."""
    source_path = Path(source_dir)
    if not source_path.exists():
        return [{"error": f"Directory not found: {source_dir}"}]

    swc_pattern = re.compile(r'(Rte_(?:Send|Receive|Write|Read)_(\w+?)_)')
    found = {}

    for ext in ("*.c", "*.h"):
        for f in source_path.rglob(ext):
            text = f.read_text(encoding="utf-8", errors="replace")
            for m in swc_pattern.finditer(text):
                name = m.group(2)
                if name not in found:
                    found[name] = {"name": f"SWC_{name}", "files": []}
                rel = str(f.relative_to(source_path))
                if rel not in found[name]["files"]:
                    found[name]["files"].append(rel)

    return list(found.values())
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_mcp_tools.py -v`
Expected: All 2 tests PASS

- [ ] **Step 5: Implement MCP server entry point**

Create `mcp/server.py`:

```python
import json
import sys
from mcp.tools import scan_rte_calls, suggest_mappings, validate_mapping, list_swc_components


TOOLS = [
    {
        "name": "scan_rte_calls",
        "description": "Scan a C source file for Rte_Send/Rte_Receive calls and nearby log output statements. Returns structured data showing each RTE call with its surrounding log statements.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "file_path": {"type": "string", "description": "Path to the C source file"}
            },
            "required": ["file_path"],
        },
    },
    {
        "name": "suggest_mappings",
        "description": "Scan a source directory for C files containing RTE calls and generate a mapping YAML suggestion. The output needs human review before use.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "source_dir": {"type": "string", "description": "Path to the source directory"}
            },
            "required": ["source_dir"],
        },
    },
    {
        "name": "validate_mapping",
        "description": "Validate a VisualLog mapping YAML file for format errors, invalid regex patterns, and missing required fields.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "mapping_path": {"type": "string", "description": "Path to the mapping YAML file"},
                "source_dir": {"type": "string", "description": "Path to source directory for cross-reference (optional)", "default": ""},
            },
            "required": ["mapping_path"],
        },
    },
    {
        "name": "list_swc_components",
        "description": "Scan source directory for SWC component names by analyzing RTE API call patterns. Returns a list of discovered components with the files they appear in.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "source_dir": {"type": "string", "description": "Path to the source directory"}
            },
            "required": ["source_dir"],
        },
    },
]

TOOL_DISPATCH = {
    "scan_rte_calls": lambda args: scan_rte_calls(args["file_path"]),
    "suggest_mappings": lambda args: suggest_mappings(args["source_dir"]),
    "validate_mapping": lambda args: validate_mapping(args["mapping_path"], args.get("source_dir", "")),
    "list_swc_components": lambda args: list_swc_components(args["source_dir"]),
}


def handle_request(request: dict) -> dict:
    method = request.get("method", "")
    req_id = request.get("id")

    if method == "initialize":
        return {"jsonrpc": "2.0", "id": req_id, "result": {
            "protocolVersion": "2024-11-05",
            "capabilities": {"tools": {}},
            "serverInfo": {"name": "visuallog-mcp", "version": "0.1.0"},
        }}

    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}}

    if method == "tools/call":
        tool_name = request["params"]["name"]
        args = request["params"].get("arguments", {})
        fn = TOOL_DISPATCH.get(tool_name)
        if not fn:
            return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Unknown tool: {tool_name}"}}
        result = fn(args)
        text = json.dumps(result, indent=2, ensure_ascii=False) if not isinstance(result, str) else result
        return {"jsonrpc": "2.0", "id": req_id, "result": {
            "content": [{"type": "text", "text": text}],
        }}

    if method == "notifications/initialized":
        return None  # notification, no response

    return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Unknown method: {method}"}}


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        request = json.loads(line)
        response = handle_request(request)
        if response is not None:
            sys.stdout.write(json.dumps(response) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()
```

- [ ] **Step 6: Create MCP config file**

Create `mcp/mcp.json`:

```json
{
  "mcpServers": {
    "visuallog": {
      "command": "python",
      "args": ["-m", "mcp.server"],
      "cwd": ".."
    }
  }
}
```

- [ ] **Step 7: Commit**

```bash
git add mcp/ tests/test_mcp_tools.py
git commit -m "feat: add MCP server with scan, suggest, validate, and list tools"
```

---

## Task 14: Integration + README

**Files:**
- Create: `mapping.yaml` (project root, copy from fixtures)
- Create: `README.md`

- [ ] **Step 1: Copy sample mapping to project root**

```bash
cp tests/fixtures/sample_mapping.yaml mapping.yaml
```

- [ ] **Step 2: Write README.md**

Create `README.md` covering:
- What VisualLog does (1 paragraph)
- Quick start: `pip install -r requirements.txt` → `uvicorn server.main:app --port 8765` → open browser
- How to load a log file (Open dialog)
- How to create a mapping file (YAML format reference + MCP server for Copilot)
- UART connection (port, baudrate)

- [ ] **Step 3: Run full test suite**

Run: `pytest tests/ -v`
Expected: All tests PASS

- [ ] **Step 4: End-to-end verification**

1. `uvicorn server.main:app --port 8765`
2. Open http://localhost:8765
3. Click Open → enter `tests/fixtures/sample.log` → Batch → Connect
4. Verify: logs appear, sequence diagram draws, filters work, clicks link bidirectionally
5. Switch to Stream mode, verify delayed playback
6. Toggle Detail mode, verify annotations appear

- [ ] **Step 5: Commit**

```bash
git add mapping.yaml README.md
git commit -m "feat: add sample mapping, README, and complete integration"
```
