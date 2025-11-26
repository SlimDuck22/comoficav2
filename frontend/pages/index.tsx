import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import axios from "axios";
import Layout from "../components/Layout";
import Sidebar from "../components/Sidebar";

const API_BASE = "http://localhost:8000";

const CanvasEditor = dynamic(() => import("../components/CanvasEditor"), { ssr: false });

type FurnitureMeta = {
  furniture_id: string;
  name: string;
  width_m: number;
  png_path: string;
};

export default function HomePage() {
  const [roomId, setRoomId] = useState<string>();
  const [roomImageUrl, setRoomImageUrl] = useState<string>();
  const [pxPerMeter, setPxPerMeter] = useState<number | null>(null);
  const [scalePoints, setScalePoints] = useState<{ x1?: number; y1?: number; x2?: number; y2?: number }>({});
  const [calibrationMode, setCalibrationMode] = useState(false);
  const [furnitureList, setFurnitureList] = useState<FurnitureMeta[]>([]);
  const [activeFurniture, setActiveFurniture] = useState<FurnitureMeta | null>(null);
  const [furnitureWidthPx, setFurnitureWidthPx] = useState<number>();
  const [furnitureHeightPx, setFurnitureHeightPx] = useState<number>();
  const [furniturePosition, setFurniturePosition] = useState({ x: 300, y: 400 });
  const [sceneId, setSceneId] = useState<string>();
  const [refinedImagePath, setRefinedImagePath] = useState<string>();
  const [refining, setRefining] = useState(false);
  const [showRefined, setShowRefined] = useState(false);
  const [refinePrompt, setRefinePrompt] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refinedUrl = useMemo(
    () => (refinedImagePath ? `${API_BASE}/${refinedImagePath}` : undefined),
    [refinedImagePath]
  );

  useEffect(() => {
    axios
      .get<FurnitureMeta[]>(`${API_BASE}/furniture`)
      .then((res) => setFurnitureList(res.data))
      .catch((err) => {
        console.error(err);
        alert("Falha ao buscar catálogo de móveis.");
      });
  }, []);

  const handleUploadRoom = useCallback(async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await axios.post(`${API_BASE}/room/upload`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const data = res.data;
    setRoomId(data.room_id);
    setRoomImageUrl(`${API_BASE}/${data.image_path}`);
    setPxPerMeter(data.px_per_meter);
    setScalePoints({});
    setCalibrationMode(false);
    setActiveFurniture(null);
    setFurnitureWidthPx(undefined);
    setFurnitureHeightPx(undefined);
    setSceneId(undefined);
    setRefinedImagePath(undefined);
    setShowRefined(false);
    setErrorMsg(null);
  }, []);

  const handleResetRoom = useCallback(() => {
    setRoomId(undefined);
    setRoomImageUrl(undefined);
    setPxPerMeter(null);
    setScalePoints({});
    setActiveFurniture(null);
    setFurnitureWidthPx(undefined);
    setFurnitureHeightPx(undefined);
    setSceneId(undefined);
    setRefinedImagePath(undefined);
    setShowRefined(false);
    setErrorMsg(null);
  }, []);

  const handleSaveScale = useCallback(
    async (distance: number) => {
      if (!roomId) return;
      const res = await axios.post(`${API_BASE}/room/${roomId}/scale`, {
        ...scalePoints,
        distance_m: distance,
      });
      setPxPerMeter(res.data.px_per_meter);
    },
    [roomId, scalePoints]
  );

  const handleSelectFurniture = useCallback(
    async (furnitureId: string) => {
      const meta = furnitureList.find((f) => f.furniture_id === furnitureId);
      if (!meta) return;
      if (!pxPerMeter) {
        alert("Calibre a escala primeiro para dimensionar o móvel corretamente.");
      }
      const widthPx = pxPerMeter ? meta.width_m * pxPerMeter : 320;
      setActiveFurniture(meta);
      setFurnitureWidthPx(widthPx);
      setFurniturePosition({ x: (1024 - widthPx) / 2, y: 512 - 80 });
      setSceneId(undefined);
      setRefinedImagePath(undefined);
      setShowRefined(false);
    },
    [furnitureList, pxPerMeter]
  );

  useEffect(() => {
    if (activeFurniture && pxPerMeter) {
      const widthPx = activeFurniture.width_m * pxPerMeter;
      setFurnitureWidthPx(widthPx);
    }
  }, [activeFurniture, pxPerMeter]);

  const handleFurnitureSizeResolve = useCallback(
    (_width: number, height: number) => {
      setFurnitureHeightPx(height);
    },
    [setFurnitureHeightPx]
  );

  const handleCreateScene = useCallback(async () => {
    if (!roomId || !activeFurniture || !furnitureWidthPx || !furnitureHeightPx) {
      alert("Envie o quarto, calibre a escala e selecione um móvel antes de criar a cena.");
      return;
    }
    const payload = {
      room_id: roomId,
      furniture_id: activeFurniture.furniture_id,
      x_px: furniturePosition.x,
      y_px: furniturePosition.y,
      width_px: furnitureWidthPx,
      height_px: furnitureHeightPx,
      rotation_deg: 0,
    };
    const res = await axios.post(`${API_BASE}/scene`, payload);
    setSceneId(res.data.scene_id);
    alert("Cena salva. Agora é só refinar!");
    setErrorMsg(null);
  }, [roomId, activeFurniture, furnitureWidthPx, furnitureHeightPx, furniturePosition]);

  const handleRefine = useCallback(async () => {
    if (!sceneId) {
      alert("Crie uma cena antes de refinar.");
      return;
    }
    setRefining(true);
    try {
      setErrorMsg(null);
      const body = refinePrompt ? { user_prompt: refinePrompt } : undefined;
      const res = await axios.post(`${API_BASE}/scene/${sceneId}/refine`, body);
      setRefinedImagePath(res.data.refined_image_path);
      setShowRefined(true);
    } catch (err: any) {
      console.error(err);
      const msg = err?.response?.data?.detail || err?.message || "Falha ao refinar a imagem.";
      setErrorMsg(String(msg));
    } finally {
      setRefining(false);
    }
  }, [sceneId, refinePrompt]);

  const absoluteFurnitureUrl = useMemo(() => {
    if (!activeFurniture) return undefined;
    return `${API_BASE}/${activeFurniture.png_path}`;
  }, [activeFurniture]);

  const canCreateScene = Boolean(
    roomId && activeFurniture && furnitureWidthPx && furnitureHeightPx && furniturePosition
  );

  return (
    <Layout
      onRefine={handleRefine}
      refining={refining}
      sceneId={sceneId}
      refinedAvailable={Boolean(refinedImagePath)}
      onToggleRefined={() => setShowRefined((v) => !v)}
      showRefined={showRefined}
    >
      {errorMsg && (
        <div className="error-bar">
          <code>{errorMsg}</code>
          <button onClick={() => setErrorMsg(null)}>Fechar</button>
        </div>
      )}
      <div className="grid">
        <Sidebar
          furnitureList={furnitureList}
          onSelectFurniture={handleSelectFurniture}
          activeFurnitureId={activeFurniture?.furniture_id}
          onCreateScene={handleCreateScene}
          canCreateScene={canCreateScene}
          sceneId={sceneId}
          refinePrompt={refinePrompt}
          onChangeRefinePrompt={setRefinePrompt}
          pxPerMeter={pxPerMeter}
          scalePoints={scalePoints}
          calibrationMode={calibrationMode}
          onToggleCalibration={() => {
            setCalibrationMode((v) => !v);
            setScalePoints({});
          }}
          onSaveScale={handleSaveScale}
        />
        <div className="canvas-area">
          <CanvasEditor
            roomImageUrl={roomImageUrl}
            refinedImageUrl={refinedUrl}
            showRefined={showRefined}
            furnitureUrl={absoluteFurnitureUrl}
            furnitureWidthPx={furnitureWidthPx}
            furnitureHeightPx={furnitureHeightPx}
            furniturePosition={furniturePosition}
            onFurniturePositionChange={(x, y) => setFurniturePosition({ x, y })}
            onFurnitureSizeResolve={handleFurnitureSizeResolve}
            calibrationMode={calibrationMode}
            scalePoints={scalePoints}
            onCalibrationPointsChange={(points) => setScalePoints((prev) => ({ ...prev, ...points }))}
            hasRoom={Boolean(roomId)}
            onUploadRoom={handleUploadRoom}
            onResetRoom={handleResetRoom}
          />
        </div>
      </div>
    </Layout>
  );
}
