from __future__ import annotations

import math
from pathlib import Path
from typing import Optional
from uuid import uuid4

from fastapi import Body, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageDraw

from .models import (
    FurnitureItem,
    RefineRequest,
    ScaleRequest,
    SceneCreateRequest,
    furniture_catalog,
)
from .runware_client import refine_scene_with_runware
from .storage import (
    ensure_data_dirs,
    load_room_metadata,
    load_scene_metadata,
    save_room_image,
    save_room_metadata,
    save_scene_metadata,
)

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
ROOMS_DIR = DATA_DIR / "rooms"
SCENES_DIR = DATA_DIR / "scenes"

app = FastAPI(title="Room Furnishing MVP")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

ensure_data_dirs(DATA_DIR)
app.mount("/data", StaticFiles(directory=DATA_DIR), name="data")


def _normalize_image(image: Image.Image) -> Image.Image:
    """
    Center-crop to square then resize to 1024x1024 to keep math simple.
    """
    image = image.convert("RGBA")
    width, height = image.size
    side = min(width, height)
    left = (width - side) // 2
    top = (height - side) // 2
    image = image.crop((left, top, left + side, top + side))
    if side != 1024:
        image = image.resize((1024, 1024), Image.Resampling.LANCZOS)
    return image


@app.post("/room/upload")
async def upload_room(file: UploadFile = File(...)):
    if file.content_type not in {"image/jpeg", "image/png"}:
        raise HTTPException(status_code=400, detail="Only JPEG or PNG files are accepted.")
    try:
        image = Image.open(file.file)
    except Exception as exc:  # pragma: no cover - simple validation
        raise HTTPException(status_code=400, detail=f"Invalid image: {exc}") from exc

    normalized = _normalize_image(image)
    room_id = str(uuid4())
    image_rel_path = f"data/rooms/{room_id}.png"
    metadata_rel_path = f"data/rooms/{room_id}.json"

    save_room_image(normalized, BASE_DIR / image_rel_path)
    metadata = {
        "room_id": room_id,
        "image_path": image_rel_path,
        "width_px": 1024,
        "height_px": 1024,
        "px_per_meter": None,
    }
    save_room_metadata(metadata, BASE_DIR / metadata_rel_path)
    return metadata


@app.post("/room/{room_id}/scale")
async def save_scale(room_id: str, payload: ScaleRequest):
    metadata = load_room_metadata(BASE_DIR, room_id)
    if not metadata:
        raise HTTPException(status_code=404, detail="Room not found.")
    dist_px = math.sqrt(
        (payload.x2 - payload.x1) ** 2 + (payload.y2 - payload.y1) ** 2
    )
    if payload.distance_m <= 0:
        raise HTTPException(status_code=400, detail="distance_m must be positive.")
    px_per_meter = dist_px / payload.distance_m
    metadata["px_per_meter"] = px_per_meter
    metadata_rel_path = f"data/rooms/{room_id}.json"
    save_room_metadata(metadata, BASE_DIR / metadata_rel_path)
    return {"room_id": room_id, "px_per_meter": px_per_meter}


@app.get("/furniture")
async def list_furniture():
    return [
        {
            "furniture_id": item.furniture_id,
            "name": item.name,
            "width_m": item.width_m,
            "png_path": item.png_path,
        }
        for item in furniture_catalog
    ]


def _get_furniture(furniture_id: str) -> Optional[FurnitureItem]:
    for item in furniture_catalog:
        if item.furniture_id == furniture_id:
            return item
    return None


@app.get("/furniture/{furniture_id}")
async def get_furniture(furniture_id: str):
    item = _get_furniture(furniture_id)
    if not item:
        raise HTTPException(status_code=404, detail="Furniture not found.")
    return {
        "furniture_id": item.furniture_id,
        "name": item.name,
        "width_m": item.width_m,
        "png_path": item.png_path,
    }


@app.post("/scene")
async def create_scene(payload: SceneCreateRequest):
    room_metadata = load_room_metadata(BASE_DIR, payload.room_id)
    if not room_metadata:
        raise HTTPException(status_code=404, detail="Room not found.")
    furniture_item = _get_furniture(payload.furniture_id)
    if not furniture_item:
        raise HTTPException(status_code=404, detail="Furniture not found.")

    scene_id = str(uuid4())
    scene_data = {
        "scene_id": scene_id,
        "room_id": payload.room_id,
        "furniture_id": payload.furniture_id,
        "x_px": payload.x_px,
        "y_px": payload.y_px,
        "width_px": payload.width_px,
        "height_px": payload.height_px,
        "rotation_deg": payload.rotation_deg,
    }
    scene_rel_path = f"data/scenes/{scene_id}.json"
    save_scene_metadata(scene_data, BASE_DIR / scene_rel_path)
    return scene_data


@app.post("/scene/{scene_id}/refine")
async def refine_scene(scene_id: str, payload: RefineRequest | None = Body(None)):
    scene = load_scene_metadata(BASE_DIR, scene_id)
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found.")

    room = load_room_metadata(BASE_DIR, scene["room_id"])
    if not room:
        raise HTTPException(status_code=404, detail="Room not found for scene.")
    furniture = _get_furniture(scene["furniture_id"])
    if not furniture:
        raise HTTPException(status_code=404, detail="Furniture not found for scene.")

    room_path = BASE_DIR / room["image_path"]
    furniture_path = BASE_DIR / furniture.png_path
    if not room_path.exists() or not furniture_path.exists():
        raise HTTPException(status_code=400, detail="Room or furniture image missing on disk.")

    try:
        room_img = Image.open(room_path).convert("RGBA")
        furniture_img = Image.open(furniture_path).convert("RGBA")
    except Exception as exc:  # pragma: no cover
        raise HTTPException(status_code=500, detail=f"Failed to load images: {exc}") from exc

    resized_furniture = furniture_img.resize(
        (int(scene["width_px"]), int(scene["height_px"])), Image.Resampling.LANCZOS
    )
    dest_x = max(0, min(1024 - resized_furniture.width, int(scene["x_px"])))
    dest_y = max(0, min(1024 - resized_furniture.height, int(scene["y_px"])))
    composite = room_img.copy()
    composite.alpha_composite(resized_furniture, dest=(dest_x, dest_y))

    composite_rel_path = f"data/scenes/{scene_id}_composite.png"
    mask_rel_path = f"data/scenes/{scene_id}_mask.png"
    refined_rel_path = f"data/scenes/{scene_id}_refined.png"
    composite_path = BASE_DIR / composite_rel_path
    mask_path = BASE_DIR / mask_rel_path
    refined_path = BASE_DIR / refined_rel_path

    composite.save(composite_path)

    # Simple rectangular mask padded to let Runware focus lighting around the furniture.
    mask = Image.new("L", (1024, 1024), 0)
    padding = 10
    x1 = max(0, int(dest_x - padding))
    y1 = max(0, int(dest_y - padding))
    x2 = min(1024, int(dest_x + resized_furniture.width + padding))
    y2 = min(1024, int(dest_y + resized_furniture.height + padding))
    draw = ImageDraw.Draw(mask)
    draw.rectangle([x1, y1, x2, y2], fill=255)
    # Extra mask overrides from the user to inpaint larger regions.
    if payload and payload.mask_overrides:
        for box in payload.mask_overrides:
            bx1 = max(0, int(min(box.x1, box.x2)))
            by1 = max(0, int(min(box.y1, box.y2)))
            bx2 = min(1024, int(max(box.x1, box.x2)))
            by2 = min(1024, int(max(box.y1, box.y2)))
            draw.rectangle([bx1, by1, bx2, by2], fill=255)
    mask.save(mask_path)

    user_prompt = (payload.user_prompt or "").strip() if payload else ""
    positive_prompt = (
        "refine shadows and lighting around the furniture, keep the furniture shape, "
        "color and position almost identical, preserve all room details, realistic photo. "
        "Allow slight orientation or placement adjustments if it improves realism."
    )
    if user_prompt:
        positive_prompt += f" User instruction: {user_prompt}"

    try:
        refine_scene_with_runware(
            composite_path=composite_path,
            mask_path=mask_path,
            positive_prompt=positive_prompt,
            negative_prompt="no distortions, no extra objects, no text, no blur, no low quality",
            output_path=refined_path,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return {"scene_id": scene_id, "refined_image_path": refined_rel_path}
