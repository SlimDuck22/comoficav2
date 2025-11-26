import React, { useState } from "react";

type Furniture = {
  furniture_id: string;
  name: string;
  width_m: number;
  png_path: string;
};

type Props = {
  furnitureList: Furniture[];
  onSelectFurniture: (furnitureId: string) => void;
  activeFurnitureId?: string;
  onCreateScene: () => void;
  canCreateScene: boolean;
  sceneId?: string;
  refinePrompt: string;
  onChangeRefinePrompt: (text: string) => void;
  pxPerMeter?: number | null;
  scalePoints: { x1?: number; y1?: number; x2?: number; y2?: number };
  calibrationMode: boolean;
  onToggleCalibration: () => void;
  onSaveScale: (distance: number) => Promise<void>;
  maskPoints: { x1?: number; y1?: number; x2?: number; y2?: number };
  maskMode: boolean;
  onToggleMaskMode: () => void;
  onClearMask: () => void;
};

export default function Sidebar({
  furnitureList,
  onSelectFurniture,
  activeFurnitureId,
  onCreateScene,
  canCreateScene,
  sceneId,
  refinePrompt,
  onChangeRefinePrompt,
  pxPerMeter,
  scalePoints,
  calibrationMode,
  onToggleCalibration,
  onSaveScale,
  maskPoints,
  maskMode,
  onToggleMaskMode,
  onClearMask,
}: Props) {
  const apiBase = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";
  const [distance, setDistance] = useState(2);
  const [savingScale, setSavingScale] = useState(false);

  const handleScale = async () => {
    if (!distance || Number.isNaN(distance) || distance <= 0) {
      alert("Informe uma distância em metros válida.");
      return;
    }
    if (
      scalePoints.x1 === undefined ||
      scalePoints.x2 === undefined ||
      scalePoints.y1 === undefined ||
      scalePoints.y2 === undefined
    ) {
      alert("Selecione dois pontos no canvas para a régua.");
      return;
    }
    if (!roomId) {
      alert("Envie a foto do quarto antes de calibrar.");
      return;
    }
    setSavingScale(true);
    try {
      await onSaveScale(distance);
    } finally {
      setSavingScale(false);
    }
  };

  return (
    <aside className="sidebar">
      <section>
        <h3>Catálogo de móveis</h3>
        <div className="furniture-list">
          {furnitureList.map((item) => (
            <div key={item.furniture_id} className="furniture-item">
              <div className="furniture-thumb">
                <img src={`${apiBase}/${item.png_path}`} alt={item.name} />
              </div>
              <div className="furniture-info">
                <div className="furniture-name">{item.name}</div>
                <div className="furniture-meta">{item.width_m} m</div>
                <button
                  className={activeFurnitureId === item.furniture_id ? "primary" : "secondary"}
                  onClick={() => onSelectFurniture(item.furniture_id)}
                >
                  {activeFurnitureId === item.furniture_id ? "Selecionado" : "Usar"}
                </button>
              </div>
            </div>
          ))}
          {furnitureList.length === 0 && <p className="small">Nenhum item retornado.</p>}
        </div>
      </section>

      <section className="panel-bottom">
        <h3>Refino & escala</h3>
        <div className="field">
          <label>Prompt de refino</label>
          <textarea
            value={refinePrompt}
            onChange={(e) => onChangeRefinePrompt(e.target.value)}
            rows={3}
            placeholder="Ex.: gire o sofá 90 graus à direita, alinhe com a TV acima"
          />
        </div>
        <div className="field">
          <label>Área extra para inpainting (opcional)</label>
          <div className="calib-row">
            <button className="ghost" onClick={onToggleMaskMode}>
              {maskMode ? "Sair da seleção" : "Selecionar área"}
            </button>
            <button className="secondary" onClick={onClearMask}>Limpar</button>
          </div>
          <p className="small">
            {maskPoints?.x1 !== undefined && maskPoints?.x2 !== undefined
              ? `Área: ${Math.round(maskPoints.x1 || 0)},${Math.round(maskPoints.y1 || 0)} → ${Math.round(
                  maskPoints.x2 || 0
                )},${Math.round(maskPoints.y2 || 0)}`
              : "Clique dois pontos no canvas para marcar a região extra."}
          </p>
        </div>
        <div className="field">
          <label>Distância em metros</label>
          <input
            type="number"
            min="0.1"
            step="0.1"
            value={distance}
            onChange={(e) => setDistance(parseFloat(e.target.value))}
          />
          <button className="secondary" onClick={handleScale} disabled={savingScale}>
            {savingScale ? "Salvando..." : "Salvar escala"}
          </button>
          <div className="calib-row">
            <button className="ghost" onClick={onToggleCalibration}>
              {calibrationMode ? "Sair do modo calibração" : "Ativar calibração"}
            </button>
            {pxPerMeter && <span className="small">px/m: {pxPerMeter.toFixed(2)}</span>}
          </div>
          <p className="small">
            Pontos:{" "}
            {scalePoints.x1 !== undefined && scalePoints.x2 !== undefined
              ? `${Math.round(scalePoints.x1)},${Math.round(scalePoints.y1)} → ${Math.round(
                  scalePoints.x2
                )},${Math.round(scalePoints.y2)}`
              : "clique dois pontos"}
          </p>
        </div>
        <button className="primary" onClick={onCreateScene} disabled={!canCreateScene}>
          {sceneId ? "Atualizar cena" : "Criar cena"}
        </button>
        {sceneId && <p className="small">Scene ID: {sceneId}</p>}
      </section>
    </aside>
  );
}
