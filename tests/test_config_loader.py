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
