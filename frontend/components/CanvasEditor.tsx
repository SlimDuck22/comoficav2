import { useEffect, useMemo, useRef, useState } from "react";
import { Image as KonvaImage, Layer, Line, Rect, Stage, Text } from "react-konva";
import useImage from "use-image";

type Point = { x?: number; y?: number };

type Props = {
  roomImageUrl?: string;
  refinedImageUrl?: string;
  showRefined: boolean;
  furnitureUrl?: string;
  furnitureWidthPx?: number;
  furnitureHeightPx?: number;
  furniturePosition: { x: number; y: number };
  onFurniturePositionChange: (x: number, y: number) => void;
  onFurnitureSizeResolve: (width: number, height: number) => void;
  calibrationMode: boolean;
  scalePoints: { x1?: number; y1?: number; x2?: number; y2?: number };
  onCalibrationPointsChange: (points: { x1?: number; y1?: number; x2?: number; y2?: number }) => void;
  hasRoom: boolean;
  onUploadRoom: (file: File) => Promise<void>;
  onResetRoom: () => void;
  maskMode: boolean;
  maskPoints: { x1?: number; y1?: number; x2?: number; y2?: number };
  onMaskPointsChange: (points: { x1?: number; y1?: number; x2?: number; y2?: number }) => void;
};

export default function CanvasEditor({
  roomImageUrl,
  refinedImageUrl,
  showRefined,
  furnitureUrl,
  furnitureWidthPx,
  furnitureHeightPx,
  furniturePosition,
  onFurniturePositionChange,
  onFurnitureSizeResolve,
  calibrationMode,
  scalePoints,
  onCalibrationPointsChange,
  hasRoom,
  onUploadRoom,
  onResetRoom,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState(720); // square stage for easier positioning

  const [roomImage] = useImage(showRefined && refinedImageUrl ? refinedImageUrl : roomImageUrl || "");
  const [furnitureImage] = useImage(furnitureUrl || "");

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0].contentRect.width;
      // Keep stage square and centered; slightly smaller to fit the card.
      const size = Math.min(width * 0.7, 720);
      setStageSize(Math.max(360, size));
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const scale = useMemo(() => {
    return stageSize / 1024;
  }, [stageSize]);

  useEffect(() => {
    if (furnitureImage && furnitureWidthPx) {
      const ratio = furnitureImage.height / furnitureImage.width;
      const computedHeight = furnitureWidthPx * ratio;
      onFurnitureSizeResolve(furnitureWidthPx, computedHeight);
    }
  }, [furnitureImage, furnitureWidthPx, onFurnitureSizeResolve]);

  const handleStageClick = (evt: any) => {
    if (!calibrationMode) return;
    const stage = evt.target.getStage();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const x = pointer.x / scale;
    const y = pointer.y / scale;
    if (scalePoints.x1 === undefined) {
      onCalibrationPointsChange({ x1: x, y1: y });
    } else {
      onCalibrationPointsChange({ ...scalePoints, x2: x, y2: y });
    }
  };

  const handleDragEnd = (evt: any) => {
    const x = evt.target.x();
    const y = evt.target.y();
    onFurniturePositionChange(x, y);
  };

  return (
    <div className={`canvas-container ${calibrationMode ? "calibrating" : ""}`} ref={containerRef}>
      {hasRoom && (
        <button className="close-room" onClick={onResetRoom} title="Remover quarto">
          ×
        </button>
      )}
      {!hasRoom ? (
        <div className="upload-overlay">
          <div className="upload-card">
            <h2>Envie a foto do quarto</h2>
            <p>Arraste uma imagem ou selecione um arquivo (será normalizado para 1024x1024).</p>
            <label className="upload-btn">
              Selecionar arquivo
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) await onUploadRoom(file);
                }}
              />
            </label>
          </div>
        </div>
      ) : (
        <Stage width={stageSize} height={stageSize} scaleX={scale} scaleY={scale} onMouseDown={handleStageClick} className="stage">
          <Layer>
            {roomImage ? (
              <KonvaImage image={roomImage} width={1024} height={1024} />
            ) : (
              <Rect width={1024} height={1024} fill="#f8faf9" />
            )}

            {furnitureImage && furnitureWidthPx && furnitureHeightPx && !(showRefined && refinedImageUrl) && (
              <KonvaImage
                image={furnitureImage}
                x={furniturePosition.x}
                y={furniturePosition.y}
                width={furnitureWidthPx}
                height={furnitureHeightPx}
                draggable
                onDragEnd={handleDragEnd}
                dragBoundFunc={(pos) => ({
                  x: Math.min(Math.max(pos.x, 0), 1024 - furnitureWidthPx),
                  y: Math.min(Math.max(pos.y, 0), 1024 - furnitureHeightPx),
                })}
              />
            )}

            {calibrationMode && (
              <>
                <Rect
                  x={0}
                  y={0}
                  width={1024}
                  height={1024}
                  fill="rgba(0, 255, 0, 0.08)"
                  stroke="#0a0"
                  strokeWidth={2}
                  listening={false}
                />
                {scalePoints.x1 !== undefined && scalePoints.y1 !== undefined && (
                  <Rect
                    x={scalePoints.x1 - 4}
                    y={scalePoints.y1 - 4}
                    width={8}
                    height={8}
                    fill="#ff6600"
                  />
                )}
                {scalePoints.x2 !== undefined && scalePoints.y2 !== undefined && (
                  <Rect
                    x={scalePoints.x2 - 4}
                    y={scalePoints.y2 - 4}
                    width={8}
                    height={8}
                    fill="#ff6600"
                  />
                )}
                {scalePoints.x1 !== undefined &&
                  scalePoints.y1 !== undefined &&
                  scalePoints.x2 !== undefined &&
                  scalePoints.y2 !== undefined && (
                    <Line
                      points={[scalePoints.x1, scalePoints.y1, scalePoints.x2, scalePoints.y2]}
                      stroke="#ff6600"
                      strokeWidth={3}
                    />
                  )}
                <Text x={16} y={16} text="Modo calibração ativo" fill="#0a0" />
              </>
            )}
          </Layer>
        </Stage>
      )}
    </div>
  );
}
