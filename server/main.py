from pathlib import Path
import json
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from server.config_loader import load_mapping_config
from server.parser import LogParser
from server.drivers.file import FileDriver
from server.drivers.uart import UartDriver
from server.ws_handler import process_log_stream

app = FastAPI(title="VisualLog")

BASE_DIR = Path(__file__).parent.parent
DEFAULT_MAPPING = BASE_DIR / "mapping.yaml"


def resolve_path(user_path: str, default: Path | None = None) -> Path:
    """Resolve a user-provided path relative to BASE_DIR."""
    if not user_path:
        if default:
            return default
        raise ValueError("No path provided")
    p = Path(user_path)
    if not p.is_absolute():
        p = BASE_DIR / p
    return p


@app.get("/api/browse")
async def browse_directory(dir: str = Query(default="")):
    """List files and subdirectories for the file browser."""
    target = resolve_path(dir, default=BASE_DIR)
    if not target.exists() or not target.is_dir():
        return JSONResponse({"error": f"Not a directory: {target}"}, status_code=400)

    items = []
    try:
        for entry in sorted(target.iterdir(), key=lambda e: (not e.is_dir(), e.name.lower())):
            if entry.name.startswith(".") or entry.name == "__pycache__":
                continue
            rel = str(entry.relative_to(BASE_DIR)).replace("\\", "/")
            items.append({
                "name": entry.name,
                "path": rel,
                "is_dir": entry.is_dir(),
            })
    except PermissionError:
        return JSONResponse({"error": "Permission denied"}, status_code=403)

    parent = None
    if target != BASE_DIR:
        parent = str(target.parent.relative_to(BASE_DIR)).replace("\\", "/")
        if parent == ".":
            parent = ""

    return {
        "current": str(target.relative_to(BASE_DIR)).replace("\\", "/") if target != BASE_DIR else "",
        "parent": parent,
        "items": items,
    }


@app.get("/api/serial-ports")
async def list_serial_ports():
    """List available serial ports."""
    try:
        from serial.tools.list_ports import comports
        ports = [{"device": p.device, "description": p.description} for p in comports()]
        return {"ports": ports}
    except ImportError:
        return {"ports": [], "error": "pyserial not installed"}


@app.websocket("/ws")
async def websocket_endpoint(
    ws: WebSocket,
    source: str = Query(default="file"),
    file: str = Query(default=""),
    mode: str = Query(default="batch"),
    mapping: str = Query(default=""),
    speed: float = Query(default=1.0),
    port: str = Query(default=""),
    baudrate: str = Query(default="115200"),
):
    await ws.accept()
    try:
        mapping_path = resolve_path(mapping, default=DEFAULT_MAPPING)
        config = load_mapping_config(mapping_path)
        parser = LogParser(config)

        if source == "uart":
            driver = UartDriver(port=port, baudrate=int(baudrate))
        else:
            file_path = resolve_path(file)
            driver = FileDriver(
                file_path, mode=mode, speed_factor=speed,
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
