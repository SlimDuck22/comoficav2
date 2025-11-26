from __future__ import annotations

import base64
import os
from pathlib import Path
from typing import Any, Dict
from uuid import uuid4

import requests

RUNWARE_ENDPOINT = "https://api.runware.ai/v1/image-inference/inpainting"


def _extract_image_bytes(response: requests.Response) -> bytes:
    content_type = response.headers.get("content-type", "")
    if content_type.startswith("image/"):
        return response.content
    data: Dict[str, Any] = response.json()
    # Try base64 blobs.
    b64_data = (
        data.get("image")
        or data.get("imageBase64")
        or data.get("image_base64")
        or (data.get("result") or {}).get("image")
    )
    if b64_data:
        return base64.b64decode(b64_data)
    # Try list with imageURL (Runware pattern).
    if isinstance(data.get("data"), list) and data["data"]:
        first = data["data"][0]
        image_url = first.get("imageURL")
        if image_url:
            img_resp = requests.get(image_url, timeout=60)
            if img_resp.status_code == 200:
                return img_resp.content
            raise RuntimeError(f"Failed to download imageURL ({img_resp.status_code}): {img_resp.text}")
    raise RuntimeError(f"Runware response did not include image data: {data}")


def refine_scene_with_runware(
    composite_path: Path,
    mask_path: Path,
    positive_prompt: str,
    negative_prompt: str,
    output_path: Path,
) -> Path:
    api_key = os.getenv("RUNWARE_API_KEY")
    model_id = os.getenv("RUNWARE_MODEL_ID")
    if not api_key or not model_id:
        # Dev fallback: if not configured, just copy composite to output so the flow keeps working locally.
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_bytes(composite_path.read_bytes())
        return output_path

    # Runware expects JSON; send images base64 to avoid multipart parsing issues.
    seed_b64 = base64.b64encode(composite_path.read_bytes()).decode("ascii")
    mask_b64 = base64.b64encode(mask_path.read_bytes()).decode("ascii")

    payload: Dict[str, Any] = {
        "taskType": "imageInference",
        "taskUUID": str(uuid4()),
        "modelId": model_id,
        "seedImage": seed_b64,
        "maskImage": mask_b64,
        "positivePrompt": positive_prompt,
        "negativePrompt": negative_prompt,
        "width": 1024,
        "height": 1024,
        "steps": 30,
        # Slightly higher strength to give the model more freedom for better blending/orientation.
        "strength": 0.38,
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    # Runware expects a list of requests.
    resp = requests.post(
        RUNWARE_ENDPOINT,
        headers=headers,
        json=[payload],
        timeout=120,
    )
    if resp.status_code != 200:
        try:
            err_json = resp.json()
            # Flatten common Runware error structure for readability.
            errors = err_json.get("errors") or []
            msg = "; ".join(e.get("message", "") for e in errors if isinstance(e, dict)) or str(err_json)
        except Exception:
            msg = resp.text
        raise RuntimeError(f"Runware call failed ({resp.status_code}): {msg}")

    image_bytes = _extract_image_bytes(resp)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_bytes(image_bytes)
    return output_path
