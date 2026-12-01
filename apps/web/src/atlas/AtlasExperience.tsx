import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ARCHITECTURE_TIERS, type ArchitectureTier } from './atlasData';
import { MigrationMatrixDrawer } from './MigrationMatrixDrawer';
import { ScaleSimulator } from './ScaleSimulator';
import { ServerRackHero } from './ServerRackHero';

interface AtlasExperienceProps {
  onEnterBlueprint: (blueprintArchId?: string) => void;
  onEnterDraw: () => void;
  onEnterServers: () => void;
}

const MECHANICAL_EASE = [0.16, 1, 0.3, 1] as const;

export function AtlasExperience({ onEnterBlueprint, onEnterDraw, onEnterServers }: AtlasExperienceProps) {
  const [scaleValue, setScaleValue] = useState(14);
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [transitionLabel, setTransitionLabel] = useState('');

  const handleSelectTier = (tier: ArchitectureTier) => {
    if (transitioning) return;
    setTransitionLabel(tier.code + ' — ' + tier.name.toUpperCase());
    setTransitioning(true);
    // Let the overlay animate in (650ms) then switch
    window.setTimeout(() => onEnterBlueprint(tier.blueprintArchId), 700);
  };

  const handleEnterDirect = () => {
    if (transitioning) return;
    setTransitionLabel('BLUEPRINT STUDIO');
    setTransitioning(true);
    window.setTimeout(() => onEnterBlueprint(), 700);
  };

  return (
    <div className="atlas-hero-shell">
      {/* Cinematic transition overlay */}
      <AnimatePresence>
        {transitioning && (
          <motion.div
            className="atlas-transition-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.42, ease: [0.4, 0, 0.2, 1] }}
          >
            <motion.div
              className="atlas-transition-content"
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.3, delay: 0.15, ease: MECHANICAL_EASE }}
            >
              <span className="atlas-transition-mono">LOADING</span>
              <span className="atlas-transition-label">{transitionLabel}</span>
              <div className="atlas-transition-bar">
                <motion.div
                  className="atlas-transition-bar-fill"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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
          <button type="button" className="atlas-btn-secondary" onClick={onEnterDraw}>
            Draw Studio
          </button>
          <button type="button" className="atlas-btn-secondary" onClick={onEnterServers}>
            Servers
          </button>
          <button
            type="button"
            className="atlas-btn-primary"
            onClick={handleEnterDirect}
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
