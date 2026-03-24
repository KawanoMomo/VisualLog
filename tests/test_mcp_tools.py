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
