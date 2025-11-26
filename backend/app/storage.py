from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Optional

from PIL import Image


def ensure_data_dirs(base_dir: Path) -> None:
    (base_dir / "rooms").mkdir(parents=True, exist_ok=True)
    (base_dir / "scenes").mkdir(parents=True, exist_ok=True)
    (base_dir / "furniture").mkdir(parents=True, exist_ok=True)


def save_room_image(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG")


def save_room_metadata(metadata: Dict[str, Any], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(metadata, indent=2))


def load_room_metadata(base_dir: Path, room_id: str) -> Optional[Dict[str, Any]]:
    metadata_path = base_dir / f"data/rooms/{room_id}.json"
    if not metadata_path.exists():
        return None
    return json.loads(metadata_path.read_text())


def save_scene_metadata(metadata: Dict[str, Any], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(metadata, indent=2))


def load_scene_metadata(base_dir: Path, scene_id: str) -> Optional[Dict[str, Any]]:
    metadata_path = base_dir / f"data/scenes/{scene_id}.json"
    if not metadata_path.exists():
        return None
    return json.loads(metadata_path.read_text())

