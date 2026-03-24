from pathlib import Path
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

app = FastAPI(title="VisualLog")

web_dir = Path(__file__).parent.parent / "web"
app.mount("/", StaticFiles(directory=str(web_dir), html=True), name="static")
