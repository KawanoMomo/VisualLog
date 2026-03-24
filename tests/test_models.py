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
