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
