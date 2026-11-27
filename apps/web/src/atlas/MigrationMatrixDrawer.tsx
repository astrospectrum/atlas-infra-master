import { AnimatePresence, motion } from 'framer-motion';
import { MIGRATION_MATRIX } from './atlasData';

interface MigrationMatrixDrawerProps {
  open: boolean;
  onClose: () => void;
}

const MECHANICAL_EASE = [0.16, 1, 0.3, 1] as const;

export function MigrationMatrixDrawer({ open, onClose }: MigrationMatrixDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="atlas-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
        >
          <motion.aside
            className="atlas-matrix-drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.42, ease: MECHANICAL_EASE }}
            onClick={(e) => e.stopPropagation()}
            aria-label="Migration Decision Matrix"
          >
            <div className="atlas-matrix-header">
              <div>
                <div className="atlas-mono-label">DECISION MATRIX // EVOLUTION TRIGGERS</div>
                <h2 className="atlas-matrix-title">Infrastructure Migration Matrix</h2>
              </div>
              <button type="button" className="atlas-btn-secondary" onClick={onClose}>
                Close [ESC]
              </button>
            </div>

            <div className="atlas-matrix-grid">
              <div className="atlas-matrix-row atlas-matrix-head">
                <div>TRANSITION</div>
                <div>TRIGGER SYMPTOMS</div>
                <div>COST / COMPLEXITY</div>
                <div>CONCRETE STACK SWAPS</div>
              </div>

              {MIGRATION_MATRIX.map((row) => (
                <div key={`${row.fromTier}-${row.toTier}`} className="atlas-matrix-row">
                  <div className="atlas-matrix-cell-transition">
                    <span className="atlas-mono-label">{row.fromTier}</span>
                    <span className="atlas-transition-arrow">-&gt;</span>
                    <span className="atlas-transition-target">{row.toTier}</span>
                  </div>

                  <ul className="atlas-matrix-list">
                    {row.triggerSymptoms.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>

                  <div className="atlas-matrix-badges">
                    <div>
                      <span className="atlas-mono-label">COST: </span>
                      <strong>{row.migrationCost}</strong>
                    </div>
                    <div>
                      <span className="atlas-mono-label">OPS: </span>
                      <strong>{row.operationalComplexity}</strong>
                    </div>
                  </div>

                  <ul className="atlas-matrix-list">
                    {row.concreteSwaps.map((swap) => (
                      <li key={swap}>{swap}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
