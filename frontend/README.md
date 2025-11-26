# Frontend – Next.js/React

MVP com layout simples (header azul, sidebar laranja, canvas verde) integrando ao backend em `http://localhost:8000`.

## Pré-requisitos
- Node 18+
- Backend rodando em `http://localhost:8000`

## Instalar e rodar
```bash
cd frontend
npm install
npm run dev
```
O app abrirá em `http://localhost:3000`.

### Rodar frontend + backend juntos
1. Instale dependências do backend (`pip install -r backend/requirements.txt`) e garanta `uvicorn` disponível no PATH/venv.
2. Na raiz do projeto, rode:
```bash
npm run dev:all --prefix frontend
```
Isso sobe `uvicorn app.main:app --reload` em `localhost:8000` e o Next em `localhost:3000` (usa `concurrently`; você pode ajustar o comando do backend conforme seu ambiente/venv).

## Fluxo
1. Faça upload do quarto (envia para `/room/upload`).
2. Ative modo de calibração, clique em dois pontos no canvas e informe a distância real; salve escala (`/room/{room_id}/scale`).
3. Selecione um móvel do catálogo (`/furniture`); ele é dimensionado com base em `px_per_meter`.
4. Arraste o móvel para a posição desejada.
5. Clique em **Criar cena** (`/scene`) para salvar a composição.
6. Use **Refinar com IA** no header para chamar `/scene/{scene_id}/refine` e visualizar a imagem refinada (toggle "Ver refinado").

O canvas usa `react-konva`; imagens do backend são servidas direto de `/data/...`.
