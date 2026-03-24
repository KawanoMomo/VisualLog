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
