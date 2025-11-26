from __future__ import annotations

from dataclasses import dataclass
from typing import List, Optional

from pydantic import BaseModel


class ScaleRequest(BaseModel):
    # Use float to accept subpixel clicks from the canvas.
    x1: float
    y1: float
    x2: float
    y2: float
    distance_m: float


class SceneCreateRequest(BaseModel):
    room_id: str
    furniture_id: str
    x_px: float
    y_px: float
    width_px: float
    height_px: float
    rotation_deg: float = 0.0


class RefineRequest(BaseModel):
    user_prompt: Optional[str] = None
    mask_overrides: Optional[List["MaskBox"]] = None


class MaskBox(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float


@dataclass
class FurnitureItem:
    furniture_id: str
    name: str
    width_m: float
    png_path: str


# Simple in-memory catalog; PNGs should live in data/furniture/.
furniture_catalog: List[FurnitureItem] = [
    FurnitureItem(
        furniture_id="sofa_3_lugares",
        name="Sofá 3 lugares cinza",
        width_m=2.1,
        png_path="data/furniture/sofa_3_lugares.png",
    ),
    FurnitureItem(
        furniture_id="poltrona_mod",
        name="Poltrona moderna",
        width_m=0.9,
        png_path="data/furniture/poltrona_mod.png",
    ),
]
