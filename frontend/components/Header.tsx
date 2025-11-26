type Props = {
  onRefine: () => void;
  refining: boolean;
  sceneId?: string;
  refinedAvailable: boolean;
  onToggleRefined: () => void;
  showRefined: boolean;
};

export default function Header({
  onRefine,
  refining,
  sceneId,
  refinedAvailable,
  onToggleRefined,
  showRefined,
}: Props) {
  return (
    <header className="header">
      <div className="header-title">comofica</div>
      <div className="header-actions">
        {refinedAvailable && (
          <button className="ghost" onClick={onToggleRefined}>
            {showRefined ? "Ver original" : "Ver refinado"}
          </button>
        )}
        <button
          className="primary"
          onClick={onRefine}
          disabled={!sceneId || refining}
          title={!sceneId ? "Crie uma cena primeiro" : "Enviar refino"}
        >
          {refining ? "Refinando..." : "Refinar com IA"}
        </button>
      </div>
    </header>
  );
}
