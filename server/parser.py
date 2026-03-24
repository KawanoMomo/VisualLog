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
