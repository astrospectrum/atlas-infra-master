import { useState } from 'react';
import { motion } from 'framer-motion';
import { ARCHITECTURE_TIERS, type ArchitectureTier } from './atlasData';
import { MigrationMatrixDrawer } from './MigrationMatrixDrawer';
import { ScaleSimulator } from './ScaleSimulator';
import { ServerRackHero } from './ServerRackHero';

interface AtlasExperienceProps {
  onEnterBlueprint: (blueprintArchId?: string) => void;
}

const MECHANICAL_EASE = [0.16, 1, 0.3, 1] as const;

export function AtlasExperience({ onEnterBlueprint }: AtlasExperienceProps) {
  const [scaleValue, setScaleValue] = useState(14);
  const [matrixOpen, setMatrixOpen] = useState(false);

  const handleSelectTier = (tier: ArchitectureTier) => {
    onEnterBlueprint(tier.blueprintArchId);
  };

  return (
    <div className="atlas-hero-shell">
      {/* Top Industrial Header */}
      <header className="atlas-hero-header">
        <div className="atlas-brand-block">
          <span className="atlas-brand-mark" aria-hidden="true" />
          <div>
            <div className="atlas-brand-title">ATLAS INFRA</div>
            <div className="atlas-mono-label">INFRASTRUCTURE ARCHITECTURE ATLAS // REV 4.2</div>
          </div>
        </div>

        <div className="atlas-header-actions">
          <button type="button" className="atlas-btn-secondary" onClick={() => setMatrixOpen(true)}>
            Decision Matrix
          </button>
          <button
            type="button"
            className="atlas-btn-primary"
            onClick={() => onEnterBlueprint()}
          >
            Enter Blueprint Studio
          </button>
        </div>
      </header>

      {/* Main Split: 3D Server Rack Hero + Scale Simulator */}
      <main className="atlas-hero-main">
        <div className="atlas-hero-stage">
          <motion.div
            className="atlas-hero-copy"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: MECHANICAL_EASE }}
          >
            <div className="atlas-mono-label">INTERACTIVE HARDWARE TOPOLOGY</div>
            <h1 className="atlas-hero-h1">
              Scale your stack with
              <br />
              architectural precision.
            </h1>
            <p className="atlas-hero-sub">
              Hover any modular server blade to inspect capacity and stack specs. Click a unit to
              zoom into its interactive blueprint, or scrub the scale simulator below.
            </p>

            {/* Quick-select Hardware Tier Index */}
            <div className="atlas-tier-index" role="list" aria-label="Architecture tiers">
              {ARCHITECTURE_TIERS.map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  className="atlas-tier-pill"
                  onClick={() => handleSelectTier(tier)}
                >
                  <span className="atlas-tier-pill-code">{tier.code}</span>
                  <span className="atlas-tier-pill-name">{tier.name}</span>
                  <span className="atlas-tier-pill-cap">{tier.capacityLabel}</span>
                </button>
              ))}
            </div>
          </motion.div>

          <ServerRackHero onSelectTier={handleSelectTier} />
        </div>

        <ScaleSimulator
          scaleValue={scaleValue}
          onChangeScale={setScaleValue}
          onOpenMatrix={() => setMatrixOpen(true)}
          onInspectBlueprint={handleSelectTier}
        />
      </main>

      <MigrationMatrixDrawer open={matrixOpen} onClose={() => setMatrixOpen(false)} />
    </div>
  );
}
