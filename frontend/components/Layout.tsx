import { ReactNode } from "react";
import Header from "./Header";

type Props = {
  children: ReactNode;
  onRefine: () => void;
  refining: boolean;
  sceneId?: string;
  refinedAvailable: boolean;
  onToggleRefined: () => void;
  showRefined: boolean;
};

export default function Layout({
  children,
  onRefine,
  refining,
  sceneId,
  refinedAvailable,
  onToggleRefined,
  showRefined,
}: Props) {
  return (
    <div className="app-container">
      <Header
        onRefine={onRefine}
        refining={refining}
        sceneId={sceneId}
        refinedAvailable={refinedAvailable}
        onToggleRefined={onToggleRefined}
        showRefined={showRefined}
      />
      <main className="main-content">{children}</main>
    </div>
  );
}
