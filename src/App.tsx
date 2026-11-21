import { ReactFlowProvider } from '@xyflow/react';
import { architectures } from './architectures';
import { useAtlasStore } from './store/useAtlasStore';
import { Canvas } from './components/Canvas';
import { LayerPanel } from './components/LayerPanel';
import { DetailCard } from './components/DetailCard';

export default function App() {
  const architectureId = useAtlasStore((s) => s.architectureId);
  const setArchitecture = useAtlasStore((s) => s.setArchitecture);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src="/atlas.svg" alt="" width={22} height={22} />
          Atlas Infra
        </div>
        <select value={architectureId} onChange={(e) => setArchitecture(e.target.value)}>
          {architectures.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <a className="gh" href="https://github.com" target="_blank" rel="noreferrer">
          open source · MIT
        </a>
      </header>
      <main className="layout">
        <LayerPanel />
        <ReactFlowProvider>
          <Canvas />
        </ReactFlowProvider>
        <DetailCard />
      </main>
    </div>
  );
}
