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
