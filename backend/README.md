# Backend – FastAPI + Runware SDXL

MVP que expõe upload do quarto, calibração de escala, catálogo de móveis, criação de cena e refino via Runware SDXL (inpainting).

## Pré-requisitos
- Python 3.10+
- Variáveis de ambiente:
  - `RUNWARE_API_KEY`
  - `RUNWARE_MODEL_ID` (modelo SDXL 1.0 1024x1024 para inpainting)

## Setup rápido
```bash
cd backend
python -m venv .venv
# Linux/macOS
source .venv/bin/activate
# Windows
.venv\Scripts\activate

pip install -r requirements.txt
```

## Rodando
```bash
uvicorn app.main:app --reload
```
O backend fica em `http://localhost:8000`. A pasta `data/` é servida em `/data` para acesso aos PNGs gerados.

## Endpoints

### Upload do quarto
```bash
curl -F "file=@/caminho/foto.jpg" http://localhost:8000/room/upload
```
Resposta: `room_id`, `image_path`, `width_px`, `height_px`, `px_per_meter=null`.

### Calibrar escala
```bash
curl -X POST http://localhost:8000/room/<room_id>/scale \
  -H "Content-Type: application/json" \
  -d '{"x1":100,"y1":200,"x2":400,"y2":200,"distance_m":2.1}'
```
Resposta: `px_per_meter`.

### Catálogo
```bash
curl http://localhost:8000/furniture
curl http://localhost:8000/furniture/sofa_3_lugares
```

### Criar cena
```bash
curl -X POST http://localhost:8000/scene \
  -H "Content-Type: application/json" \
  -d '{
    "room_id":"<room_id>",
    "furniture_id":"sofa_3_lugares",
    "x_px":300,"y_px":500,
    "width_px":450,"height_px":200,
    "rotation_deg":0
  }'
```

### Refino com IA
```bash
curl -X POST http://localhost:8000/scene/<scene_id>/refine
```
Resposta: `refined_image_path` (ex.: `data/scenes/<scene>_refined.png`, servida em `/data/...`).

## Notas
- A normalização de upload faz crop central para 1024x1024.
- A máscara de inpainting é um retângulo com padding de 10 px ao redor do móvel para melhorar luz/sombra.
- PNGs dos móveis devem estar em `data/furniture/` com os nomes declarados no catálogo (`app/models.py`).
