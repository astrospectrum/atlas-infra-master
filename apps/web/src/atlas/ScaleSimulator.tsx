import { motion } from 'framer-motion';
import {
  formatSimulatedUsers,
  getTierForScaleSlider,
  type ArchitectureTier,
} from './atlasData';
import { TopologySchematic } from './TopologySchematic';

interface ScaleSimulatorProps {
  scaleValue: number;
  onChangeScale: (value: number) => void;
  onOpenMatrix: () => void;
  onInspectBlueprint: (tier: ArchitectureTier) => void;
}

const MECHANICAL_EASE = [0.16, 1, 0.3, 1] as const;

export function ScaleSimulator({
  scaleValue,
  onChangeScale,
  onOpenMatrix,
  onInspectBlueprint,
}: ScaleSimulatorProps) {
  const activeTier = getTierForScaleSlider(scaleValue);
  const telemetry = formatSimulatedUsers(scaleValue);
  const bottlenecks = activeTier.nodes.filter(
    (n) => typeof n.bottleneckAt === 'number' && scaleValue >= n.bottleneckAt,
  );

  return (
    <motion.section
      className="atlas-simulator-panel"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: MECHANICAL_EASE }}
    >
      {/* Top Telemetry Bar */}
      <div className="atlas-sim-topbar">
        <div className="atlas-sim-metric-group">
          <div className="atlas-sim-metric">
            <span className="atlas-mono-label">CONCURRENT SCALE</span>
            <span className="atlas-metric-value">{telemetry.users}</span>
          </div>
          <div className="atlas-sim-metric">
            <span className="atlas-mono-label">THROUGHPUT</span>
            <span className="atlas-metric-value">{telemetry.rps}</span>
          </div>
          <div className="atlas-sim-metric">
            <span className="atlas-mono-label">TARGET LATENCY</span>
            <span className="atlas-metric-value">{telemetry.latency}</span>
          </div>
          <div className="atlas-sim-metric">
            <span className="atlas-mono-label">RECOMMENDED TIER</span>
            <span className="atlas-metric-value atlas-accent-text">{activeTier.name}</span>
          </div>
        </div>

        <div className="atlas-sim-actions">
          <button type="button" className="atlas-btn-secondary" onClick={onOpenMatrix}>
            Migration Matrix
          </button>
          <button
            type="button"
            className="atlas-btn-primary"
            onClick={() => onInspectBlueprint(activeTier)}
          >
            Open Full Blueprint
          </button>
        </div>
      </div>

      {/* Tactile Mechanical Scale Slider */}
      <div className="atlas-slider-container">
        <div className="atlas-slider-ticks">
          {[
            { label: '1K', value: 5 },
            { label: '50K', value: 25 },
            { label: '500K', value: 55 },
            { label: '5M', value: 82 },
            { label: '10M+', value: 98 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              className={`atlas-tick-btn ${Math.abs(scaleValue - preset.value) < 8 ? 'is-active' : ''}`}
              onClick={() => onChangeScale(preset.value)}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={scaleValue}
          onChange={(e) => onChangeScale(Number(e.target.value))}
          className="atlas-mechanical-slider"
          aria-label="Concurrent user scale simulator"
        />
      </div>

      {/* Real-time Schematic Morphing + Bottleneck Warnings */}
      <div className="atlas-sim-body">
        <TopologySchematic tier={activeTier} scaleValue={scaleValue} />

        <div className="atlas-bottleneck-rail">
          <div className="atlas-mono-label">SYSTEM TELEMETRY &amp; BOTTLENECKS</div>
          {bottlenecks.length === 0 ? (
            <div className="atlas-status-nominal">
              <span className="atlas-dot-nominal" />
              <div>
                <div className="atlas-status-title">Nominal Headroom</div>
                <div className="atlas-status-desc">
                  Current {activeTier.name} topology operates within safe CPU and IOPS margins.
                </div>
              </div>
            </div>
          ) : (
            bottlenecks.map((b) => (
              <div key={b.id} className="atlas-status-warning">
                <span className="atlas-dot-warning" />
                <div>
                  <div className="atlas-status-title">{b.label} Bottleneck</div>
                  <div className="atlas-status-desc">{b.bottleneckReason}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </motion.section>
  );
}
