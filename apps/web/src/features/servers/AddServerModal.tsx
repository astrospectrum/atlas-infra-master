import { useState } from 'react';
import type {
  CreateK8sClusterInput,
  CreateServerInput,
  CreateVmInput,
  GpuSpec,
  MetadataEntry,
} from '@atlas/shared';

interface AddServerModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CreateServerInput) => Promise<void>;
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: 'var(--bg-inset)',
  borderTop: '1px solid var(--border)',
  borderLeft: '1px solid var(--border)',
  borderRight: '1px solid var(--border)',
  borderBottom: '1px solid var(--border)',
  borderRadius: 4,
  padding: '7px 10px',
  color: 'var(--ink-primary)',
  fontSize: 12,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  outline: 'none',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 10,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  color: 'var(--ink-muted)',
  marginBottom: 4,
  fontWeight: 700,
  letterSpacing: '0.05em',
  textTransform: 'uppercase',
};

export function AddServerModal({ open, onClose, onSubmit }: AddServerModalProps) {
  const [name, setName] = useState('');
  const [hostname, setHostname] = useState('');
  const [environment, setEnvironment] = useState('Production');
  const [tagsText, setTagsText] = useState('');
  const [os, setOs] = useState('Ubuntu 24.04 LTS');

  const [cpuModel, setCpuModel] = useState('');
  const [cpuCores, setCpuCores] = useState('');
  const [ramGb, setRamGb] = useState('');
  const [ramType, setRamType] = useState('DDR5');
  const [storageGb, setStorageGb] = useState('');
  const [storageType, setStorageType] = useState<'NVMe' | 'SSD' | 'HDD' | 'RAID' | 'Other'>('NVMe');

  const [hasGpu, setHasGpu] = useState(false);
  const [gpus, setGpus] = useState<GpuSpec[]>([{ model: '', vramGb: 24, count: 1 }]);

  const [networkSpeed, setNetworkSpeed] = useState('');
  const [location, setLocation] = useState('');
  const [provider, setProvider] = useState('');
  const [metadata, setMetadata] = useState<MetadataEntry[]>([]);

  const [vms, setVms] = useState<CreateVmInput[]>([]);
  const [k8sClusters, setK8sClusters] = useState<CreateK8sClusterInput[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Server name is required');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        hostname: hostname.trim() || null,
        environment,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        os: os.trim() || null,
        cpuModel: cpuModel.trim() || null,
        cpuCores: cpuCores ? Number(cpuCores) : null,
        ramGb: ramGb ? Number(ramGb) : null,
        ramType: ramType.trim() || null,
        storageGb: storageGb ? Number(storageGb) : null,
        storageType,
        gpus: hasGpu ? gpus.filter((g) => g.model.trim()) : [],
        networkSpeed: networkSpeed.trim() || null,
        location: location.trim() || null,
        provider: provider.trim() || null,
        metadata: metadata.filter((m) => m.key.trim()),
        vms: vms.filter((v) => v.name.trim()),
        k8sClusters: k8sClusters.filter((k) => k.name.trim()),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create server');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgb(0 0 0 / 0.5)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 740,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: 'var(--bg-card)',
          borderTop: '1px solid var(--border)',
          borderLeft: '1px solid var(--border)',
          borderRight: '1px solid var(--border)',
          borderBottom: '1px solid var(--border)',
          boxShadow: 'var(--shadow-popover)',
          borderRadius: 6,
          padding: 22,
          color: 'var(--ink-primary)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Add Server / Infrastructure</h2>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--ink-muted)',
              fontSize: 18,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {error && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              background: 'var(--status-bad-bg)',
              border: '1px solid var(--status-bad-border)',
              color: 'var(--status-bad)',
              fontSize: 12,
            }}
          >
            {error}
          </div>
        )}

        {/* 1. Basic Info */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--signal-accent)', textTransform: 'uppercase' }}>
            1. Basic Info
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>Server Name *</label>
              <input
                style={inputStyle}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. prod-eu-node-01"
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Hostname / IP</label>
              <input
                style={inputStyle}
                value={hostname}
                onChange={(e) => setHostname(e.target.value)}
                placeholder="e.g. 10.0.1.24 or node1.internal"
              />
            </div>
            <div>
              <label style={labelStyle}>Environment</label>
              <select
                style={inputStyle}
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
              >
                <option value="Production">Production</option>
                <option value="Staging">Staging</option>
                <option value="Home Lab">Home Lab</option>
                <option value="Development">Development</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>OS / Software</label>
              <input
                style={inputStyle}
                value={os}
                onChange={(e) => setOs(e.target.value)}
                placeholder="e.g. Ubuntu 24.04 LTS / Proxmox VE 8"
              />
            </div>
          </div>
          <div>
            <label style={labelStyle}>Tags (comma-separated)</label>
            <input
              style={inputStyle}
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="e.g. bare-metal, eu-central, gpu-cluster"
            />
          </div>
        </section>

        {/* 2. Hardware Specs */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--signal-accent)', textTransform: 'uppercase' }}>
            2. Hardware Specs
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>CPU Model</label>
              <input
                style={inputStyle}
                value={cpuModel}
                onChange={(e) => setCpuModel(e.target.value)}
                placeholder="e.g. AMD EPYC 9354P"
              />
            </div>
            <div>
              <label style={labelStyle}>CPU Cores</label>
              <input
                type="number"
                style={inputStyle}
                value={cpuCores}
                onChange={(e) => setCpuCores(e.target.value)}
                placeholder="32"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>RAM (GB)</label>
              <input
                type="number"
                style={inputStyle}
                value={ramGb}
                onChange={(e) => setRamGb(e.target.value)}
                placeholder="128"
              />
            </div>
            <div>
              <label style={labelStyle}>RAM Type</label>
              <input
                style={inputStyle}
                value={ramType}
                onChange={(e) => setRamType(e.target.value)}
                placeholder="DDR5 ECC"
              />
            </div>
            <div>
              <label style={labelStyle}>Storage (GB)</label>
              <input
                type="number"
                style={inputStyle}
                value={storageGb}
                onChange={(e) => setStorageGb(e.target.value)}
                placeholder="2000"
              />
            </div>
            <div>
              <label style={labelStyle}>Storage Type</label>
              <select
                style={inputStyle}
                value={storageType}
                onChange={(e) =>
                  setStorageType(e.target.value as 'NVMe' | 'SSD' | 'HDD' | 'RAID' | 'Other')
                }
              >
                <option value="NVMe">NVMe</option>
                <option value="SSD">SSD</option>
                <option value="HDD">HDD</option>
                <option value="RAID">RAID</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Optional GPUs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
            <input
              id="has-gpu-toggle"
              type="checkbox"
              checked={hasGpu}
              onChange={(e) => setHasGpu(e.target.checked)}
            />
            <label htmlFor="has-gpu-toggle" style={{ fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              This server has GPU(s)
            </label>
          </div>

          {hasGpu && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingLeft: 10, borderLeft: '2px solid var(--signal-accent-border)' }}>
              {gpus.map((gpu, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: 8 }}>
                  <input
                    style={inputStyle}
                    placeholder="GPU Model (e.g. NVIDIA RTX 4090)"
                    value={gpu.model}
                    onChange={(e) =>
                      setGpus(gpus.map((g, i) => (i === idx ? { ...g, model: e.target.value } : g)))
                    }
                  />
                  <input
                    type="number"
                    style={inputStyle}
                    placeholder="VRAM GB"
                    value={gpu.vramGb ?? ''}
                    onChange={(e) =>
                      setGpus(
                        gpus.map((g, i) =>
                          i === idx ? { ...g, vramGb: Number(e.target.value) || undefined } : g,
                        ),
                      )
                    }
                  />
                  <input
                    type="number"
                    style={inputStyle}
                    placeholder="Count"
                    value={gpu.count}
                    onChange={(e) =>
                      setGpus(
                        gpus.map((g, i) =>
                          i === idx ? { ...g, count: Math.max(1, Number(e.target.value)) } : g,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setGpus(gpus.filter((_, i) => i !== idx))}
                    style={{
                      background: 'var(--status-bad-bg)',
                      color: 'var(--status-bad)',
                      border: 'none',
                      borderRadius: 6,
                      padding: '0 10px',
                      cursor: 'pointer',
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setGpus([...gpus, { model: '', vramGb: 24, count: 1 }])}
                style={{
                  alignSelf: 'flex-start',
                  background: 'var(--signal-accent-subtle)',
                  color: 'var(--signal-accent)',
                  border: '1px solid var(--signal-accent-border)',
                  borderRadius: 6,
                  padding: '4px 10px',
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                + Add Another GPU
              </button>
            </div>
          )}
        </section>

        {/* 3. Additional Details */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--signal-accent)', textTransform: 'uppercase' }}>
            3. Additional Details
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>Network Speed</label>
              <input
                style={inputStyle}
                value={networkSpeed}
                onChange={(e) => setNetworkSpeed(e.target.value)}
                placeholder="e.g. 10 Gbps"
              />
            </div>
            <div>
              <label style={labelStyle}>Location</label>
              <input
                style={inputStyle}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Falkenstein, DE"
              />
            </div>
            <div>
              <label style={labelStyle}>Provider</label>
              <input
                style={inputStyle}
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="e.g. Hetzner / Self-hosted"
              />
            </div>
          </div>

          {metadata.map((m, idx) => (
            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8 }}>
              <input
                style={inputStyle}
                placeholder="Key (e.g. rack)"
                value={m.key}
                onChange={(e) =>
                  setMetadata(metadata.map((item, i) => (i === idx ? { ...item, key: e.target.value } : item)))
                }
              />
              <input
                style={inputStyle}
                placeholder="Value (e.g. A-12)"
                value={m.value}
                onChange={(e) =>
                  setMetadata(metadata.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item)))
                }
              />
              <button
                type="button"
                onClick={() => setMetadata(metadata.filter((_, i) => i !== idx))}
                style={{
                  background: 'var(--status-bad-bg)',
                  color: 'var(--status-bad)',
                  border: 'none',
                  borderRadius: 6,
                  padding: '0 10px',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setMetadata([...metadata, { key: '', value: '' }])}
            style={{
              alignSelf: 'flex-start',
              background: 'var(--border)',
              color: 'var(--ink-secondary)',
              border: '1px solid var(--bg-inset)',
              borderRadius: 6,
              padding: '4px 10px',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            + Add Custom Metadata
          </button>
        </section>

        {/* 4. Nested Virtualization (VMs & K8s) */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--signal-accent)', textTransform: 'uppercase' }}>
            4. Virtual Machines & Kubernetes Clusters
          </div>

          {vms.map((vm, idx) => (
            <div
              key={idx}
              style={{
                display: 'grid',
                gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr auto',
                gap: 6,
                padding: 8,
                borderRadius: 8,
                background: 'rgb(0 0 0 / 0.5)',
              }}
            >
              <input
                style={inputStyle}
                placeholder="VM Name"
                value={vm.name}
                onChange={(e) =>
                  setVms(vms.map((v, i) => (i === idx ? { ...v, name: e.target.value } : v)))
                }
              />
              <input
                type="number"
                style={inputStyle}
                placeholder="vCPU"
                value={vm.vcpu}
                onChange={(e) =>
                  setVms(vms.map((v, i) => (i === idx ? { ...v, vcpu: Number(e.target.value) || 1 } : v)))
                }
              />
              <input
                type="number"
                style={inputStyle}
                placeholder="RAM GB"
                value={vm.ramGb}
                onChange={(e) =>
                  setVms(vms.map((v, i) => (i === idx ? { ...v, ramGb: Number(e.target.value) || 1 } : v)))
                }
              />
              <input
                type="number"
                style={inputStyle}
                placeholder="Disk GB"
                value={vm.storageGb}
                onChange={(e) =>
                  setVms(
                    vms.map((v, i) =>
                      i === idx ? { ...v, storageGb: Number(e.target.value) || 10 } : v,
                    ),
                  )
                }
              />
              <select
                style={inputStyle}
                value={vm.status}
                onChange={(e) =>
                  setVms(
                    vms.map((v, i) =>
                      i === idx
                        ? { ...v, status: e.target.value as 'running' | 'stopped' | 'paused' | 'provisioning' }
                        : v,
                    ),
                  )
                }
              >
                <option value="running">running</option>
                <option value="stopped">stopped</option>
                <option value="paused">paused</option>
                <option value="provisioning">provisioning</option>
              </select>
              <button
                type="button"
                onClick={() => setVms(vms.filter((_, i) => i !== idx))}
                style={{
                  background: 'var(--status-bad-bg)',
                  color: 'var(--status-bad)',
                  border: 'none',
                  borderRadius: 6,
                  padding: '0 8px',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>
          ))}

          {k8sClusters.map((cl, idx) => (
            <div
              key={idx}
              style={{
                display: 'grid',
                gridTemplateColumns: '2fr 1fr 1fr auto',
                gap: 6,
                padding: 8,
                borderRadius: 8,
                background: 'rgb(0 0 0 / 0.5)',
              }}
            >
              <input
                style={inputStyle}
                placeholder="K8s Cluster Name"
                value={cl.name}
                onChange={(e) =>
                  setK8sClusters(
                    k8sClusters.map((c, i) => (i === idx ? { ...c, name: e.target.value } : c)),
                  )
                }
              />
              <input
                style={inputStyle}
                placeholder="Version (1.31)"
                value={cl.version}
                onChange={(e) =>
                  setK8sClusters(
                    k8sClusters.map((c, i) => (i === idx ? { ...c, version: e.target.value } : c)),
                  )
                }
              />
              <select
                style={inputStyle}
                value={cl.nodeRole}
                onChange={(e) =>
                  setK8sClusters(
                    k8sClusters.map((c, i) =>
                      i === idx
                        ? { ...c, nodeRole: e.target.value as 'control-plane' | 'worker' | 'all-in-one' }
                        : c,
                    ),
                  )
                }
              >
                <option value="control-plane">control-plane</option>
                <option value="worker">worker</option>
                <option value="all-in-one">all-in-one</option>
              </select>
              <button
                type="button"
                onClick={() => setK8sClusters(k8sClusters.filter((_, i) => i !== idx))}
                style={{
                  background: 'var(--status-bad-bg)',
                  color: 'var(--status-bad)',
                  border: 'none',
                  borderRadius: 6,
                  padding: '0 8px',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>
          ))}

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() =>
                setVms([
                  ...vms,
                  { name: '', vcpu: 2, ramGb: 4, storageGb: 40, os: 'Ubuntu 24.04', status: 'running' },
                ])
              }
              style={{
                background: 'var(--signal-accent-subtle)',
                color: 'var(--signal-accent)',
                border: '1px solid var(--signal-accent-border)',
                borderRadius: 6,
                padding: '5px 10px',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              + Add VM
            </button>
            <button
              type="button"
              onClick={() =>
                setK8sClusters([
                  ...k8sClusters,
                  { name: '', version: '1.31', nodeRole: 'worker', status: 'active', metadata: [] },
                ])
              }
              style={{
                background: 'var(--bg-inset)',
                color: 'var(--layer-compute)',
                border: '1px solid var(--border)',
                borderRadius: 6,
                padding: '5px 10px',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              + Add K8s Cluster
            </button>
          </div>
        </section>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 6 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: '1px solid var(--border)',
              color: 'var(--ink-secondary)',
              borderRadius: 8,
              padding: '8px 16px',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            style={{
              background: 'var(--primary)',
              border: '1px solid var(--signal-accent)',
              color: 'var(--primary-foreground)',
              borderRadius: 4,
              padding: '8px 18px',
              fontSize: 12,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontWeight: 700,
              cursor: submitting ? 'not-allowed' : 'pointer',
            }}
          >
            {submitting ? 'Saving...' : 'Save Server'}
          </button>
        </div>
      </form>
    </div>
  );
}
