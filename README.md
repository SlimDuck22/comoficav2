# comofica – MVP de staging virtual (backend FastAPI + frontend Next.js)

Projeto full-stack para upload de fotos de quarto, calibração de escala, posicionamento de móveis em PNG e refino via inpainting na Runware SDXL.

## Visão geral
- **Backend**: FastAPI (Python 3.10+), salva uploads em `backend/data/rooms`, cenas em `backend/data/scenes`, PNGs de móveis em `backend/data/furniture`. Expõe endpoints REST e serve arquivos em `/data`.
- **Frontend**: Next.js (React) consumindo o backend em `http://localhost:8000`. Layout claro, catálogo com thumbnails, canvas 1024×1024 com drag-and-drop e seleção de área extra de inpainting.

## Pré-requisitos
- Python 3.10+ e `pip`
- Node.js 18+ e `npm`
- (Opcional, para IA) Conta Runware + variáveis:
  - `RUNWARE_API_KEY`
  - `RUNWARE_MODEL_ID` (modelo de inpainting SDXL 1024×1024)

## Estrutura
- `backend/` – FastAPI, requisitos Python, dados em `backend/data`
- `frontend/` – Next.js/React, UI do MVP
- `backend/data/furniture/` – coloque aqui os PNGs transparentes dos móveis (nomes definidos em `backend/app/models.py`)

## Setup rápido (Windows PowerShell)
```powershell
# Backend
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
setx RUNWARE_API_KEY "sua_chave"
setx RUNWARE_MODEL_ID "seu_model_id"
uvicorn app.main:app --reload  # http://localhost:8000

# Frontend (novo terminal)
cd frontend
npm install
npm run dev  # http://localhost:3000
```

## Setup rápido (macOS/Linux bash)
```bash
# Backend
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export RUNWARE_API_KEY="sua_chave"
export RUNWARE_MODEL_ID="seu_model_id"
uvicorn app.main:app --reload  # http://localhost:8000

# Frontend (outro shell)
cd frontend
npm install
npm run dev  # http://localhost:3000
```

## Rodar tudo junto (opcional)
No Windows, ajuste o comando do backend no `frontend/package.json` se precisar apontar para outro venv. Depois:
```powershell
npm run dev:all --prefix frontend
```
Isso sobe `uvicorn` (backend) e `next dev` (frontend) em paralelo.

## Fluxo de uso
1) Abra `http://localhost:3000`.
2) Faça upload do quarto (cartão central). A imagem é normalizada para 1024×1024.
3) Calibre escala: ative “Ativar calibração”, clique dois pontos no canvas, informe metros e “Salvar escala”.
4) Selecione um móvel no catálogo (thumb + nome); arraste-o no canvas para posicionar.
5) Opcional: selecione área extra de inpainting (botão “Selecionar área” e dois cliques no canvas) para remover/ajustar além do móvel.
6) Salve a cena (“Criar/Atualizar cena”).
7) Refine com IA (header). Se `RUNWARE_*` não estiverem setados, o backend faz fallback copiando o composite.
8) Toggle “Ver original/Ver refinado” no header para comparar.

## Endpoints principais (backend)
- `POST /room/upload` – upload de quarto (PNG/JPEG), salva em `data/rooms/{room_id}.png`
- `POST /room/{room_id}/scale` – salva `px_per_meter`
- `GET /furniture` e `GET /furniture/{id}` – catálogo (metadados em `backend/app/models.py`)
- `POST /scene` – cria cena (posicionamento)
- `POST /scene/{scene_id}/refine` – compõe, gera máscara (mais overrides se enviados) e chama Runware
- Arquivos estáticos servidos em `/data/...`

## Notas sobre inpainting Runware
- Usa imagem composta como seed e máscara (retângulo do móvel + retângulos extras se enviados em `mask_overrides`).
- Prompt positivo inclui instrução do usuário (`user_prompt`) e ênfase em luz/sombra; `strength` ajustado para 0.38.
- Respostas com `imageURL` são baixadas automaticamente pelo backend.
- Falta de `RUNWARE_API_KEY/MODEL_ID` ativa fallback (copia composite para `*_refined.png`).

## Como publicar no GitHub
1) Crie o repositório no GitHub (vazio).
2) Na raiz do projeto, inicialize git (se ainda não): `git init`
3) Adicione e faça commit:
```bash
git add .
git commit -m "Add comofica MVP (FastAPI + Next.js)"
```
4) Aponte para o remoto e envie:
```bash
git remote add origin <URL-do-repo>
git push -u origin main
```

## Manutenção
- PNGs de móveis: colocar em `backend/data/furniture/` com nomes definidos em `backend/app/models.py`.
- Dados gerados: uploads e refinados ficam em `backend/data/rooms` e `backend/data/scenes`.
- Ajustes de UI/tema: `frontend/styles/globals.css`.
- Ajustes de integração Runware: `backend/app/runware_client.py`.

## Suporte
Em caso de dúvidas sobre instalação ou execução em outra máquina, verifique versões (Python 3.10+, Node 18+) e variáveis de ambiente. Para problemas de refino, revisar logs do backend e a resposta da Runware (erros são retornados no JSON).
