from pathlib import Path
import json
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from fastapi.staticfiles import StaticFiles
from server.config_loader import load_mapping_config
from server.parser import LogParser
from server.drivers.file import FileDriver
from server.ws_handler import process_log_stream

app = FastAPI(title="VisualLog")

BASE_DIR = Path(__file__).parent.parent
DEFAULT_MAPPING = BASE_DIR / "mapping.yaml"


@app.websocket("/ws")
async def websocket_endpoint(
    ws: WebSocket,
    file: str = Query(default=""),
    mode: str = Query(default="batch"),
    mapping: str = Query(default=""),
    speed: float = Query(default=1.0),
):
    await ws.accept()
    try:
        mapping_path = Path(mapping) if mapping else DEFAULT_MAPPING
        config = load_mapping_config(mapping_path)
        parser = LogParser(config)

        driver = FileDriver(
            Path(file), mode=mode, speed_factor=speed,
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
