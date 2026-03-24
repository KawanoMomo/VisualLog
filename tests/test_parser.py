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
    assert matched_count == 5
