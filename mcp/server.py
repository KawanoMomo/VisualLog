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
