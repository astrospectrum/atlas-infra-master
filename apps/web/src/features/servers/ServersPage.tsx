import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { CreateServerInput, ServerDto } from '@atlas/shared';
import { AddServerModal } from './AddServerModal';
import { serversApi } from './api';

interface ServersPageProps {
  onBackToApp: () => void;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const chassisBevel: React.CSSProperties = {
  background: '#191b1f',
  borderTop: '1px solid #2e323b',
  borderLeft: '1px solid #2a2d35',
  borderRight: '1px solid #0b0c0e',
  borderBottom: '1px solid #090a0c',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04), 0 8px 20px rgba(0,0,0,0.45)',
};

const recessedBay: React.CSSProperties = {
  background: '#0e1013',
  borderTop: '1px solid #070809',
  borderLeft: '1px solid #08090b',
  borderRight: '1px solid #262930',
  borderBottom: '1px solid #2a2e36',
  boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.65)',
};

function Led({ color = '#10b981', pulse = false }: { color?: string; pulse?: boolean }) {
  return (
    <span
      style={{
        display: 'inline-block',
        width: 7,
        height: 7,
        borderRadius: '50%',
        background: color,
        boxShadow: `0 0 6px ${color}99, inset 0 1px 1px rgba(255,255,255,0.5)`,
        animation: pulse ? 'pulse 2s infinite' : undefined,
        flexShrink: 0,
      }}
    />
  );
}

function RackScrew() {
  return (
    <span
      style={{
        width: 8,
        height: 8,
        borderRadius: '50%',
        background: '#2a2e37',
        border: '1px solid #0d0e11',
        boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.18)',
        display: 'inline-block',
      }}
    />
  );
}

export default function ServersPage({ onBackToApp }: ServersPageProps) {
  const [servers, setServers] = useState<ServerDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const loadServers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await serversApi.list();
      setServers(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load servers (sign in required)');
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadServers();
  }, [loadServers]);

  const handleCreate = async (input: CreateServerInput) => {
    const created = await serversApi.create(input);
    setServers((prev) => [created, ...prev]);
    setSelectedId(created.id);
  };

  const handleDeleteServer = async (id: string) => {
    await serversApi.remove(id);
    setServers((prev) => prev.filter((s) => s.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const handleAddQuickVm = async (serverId: string) => {
    const name = window.prompt('VM Name:');
    if (!name?.trim()) return;
    const vm = await serversApi.addVm(serverId, {
      name: name.trim(),
      vcpu: 2,
      ramGb: 4,
      storageGb: 40,
      os: 'Ubuntu 24.04',
      status: 'running',
    });
    setServers((prev) =>
      prev.map((s) => (s.id === serverId ? { ...s, vms: [...s.vms, vm] } : s)),
    );
  };

  const handleDeleteVm = async (serverId: string, vmId: string) => {
    await serversApi.deleteVm(serverId, vmId);
    setServers((prev) =>
      prev.map((s) =>
        s.id === serverId ? { ...s, vms: s.vms.filter((v) => v.id !== vmId) } : s,
      ),
    );
  };

  const handleAddQuickK8s = async (serverId: string) => {
    const name = window.prompt('Kubernetes Cluster Name:');
    if (!name?.trim()) return;
    const cluster = await serversApi.addK8sCluster(serverId, {
      name: name.trim(),
      version: '1.31',
      nodeRole: 'worker',
      status: 'active',
      metadata: [],
    });
    setServers((prev) =>
      prev.map((s) =>
        s.id === serverId ? { ...s, k8sClusters: [...s.k8sClusters, cluster] } : s,
      ),
    );
  };

  const handleDeleteK8s = async (serverId: string, clusterId: string) => {
    await serversApi.deleteK8sCluster(serverId, clusterId);
    setServers((prev) =>
      prev.map((s) =>
        s.id === serverId
          ? { ...s, k8sClusters: s.k8sClusters.filter((c) => c.id !== clusterId) }
          : s,
      ),
    );
  };

  const selected = servers.find((s) => s.id === selectedId) ?? null;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#111215',
        backgroundImage:
          'radial-gradient(rgba(255,255,255,0.03) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
        color: '#e5e7eb',
        padding: '20px 28px',
        fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
      }}
    >
      {/* Top Hardware Console Bar */}
      <header
        style={{
          ...chassisBevel,
          borderRadius: 6,
          padding: '12px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 22,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button
            type="button"
            onClick={onBackToApp}
            style={{
              ...chassisBevel,
              background: '#22252b',
              color: '#d1d5db',
              borderRadius: 4,
              padding: '6px 12px',
              fontSize: 12,
              fontFamily: MONO,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            ← EXIT RACK
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Led color="#10b981" />
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                ATLAS // HARDWARE RACK &amp; TOPOLOGY
              </div>
              <div style={{ fontSize: 11, color: '#8b929e', fontFamily: MONO }}>
                {servers.length} PHYSICAL NODES · {servers.reduce((a, s) => a + s.vms.length, 0)} VMs ·{' '}
                {servers.reduce((a, s) => a + s.k8sClusters.length, 0)} K8S
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          style={{
            background: '#d97706',
            color: '#111215',
            border: '1px solid #f59e0b',
            borderRadius: 4,
            padding: '7px 16px',
            fontSize: 12,
            fontFamily: MONO,
            fontWeight: 700,
            letterSpacing: '0.04em',
            cursor: 'pointer',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 2px 6px rgba(0,0,0,0.4)',
          }}
        >
          + PROVISION NODE
        </button>
      </header>

      {error && (
        <div
          style={{
            ...recessedBay,
            padding: '10px 14px',
            borderRadius: 4,
            borderLeft: '3px solid #ef4444',
            color: '#fca5a5',
            marginBottom: 16,
            fontSize: 12,
            fontFamily: MONO,
          }}
        >
          ERR // {error}
        </div>
      )}

      {loading ? (
        <div style={{ fontFamily: MONO, fontSize: 13, color: '#8b929e' }}>
          SCANNING RACK BUS...
        </div>
      ) : servers.length === 0 ? (
        <div
          style={{
            ...recessedBay,
            borderRadius: 6,
            padding: 48,
            textAlign: 'center',
            fontFamily: MONO,
            color: '#8b929e',
            fontSize: 13,
          }}
        >
          RACK EMPTY — CLICK [+ PROVISION NODE] TO MOUNT FIRST SERVER
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 22, alignItems: 'start' }}>
          {/* Left: 19-inch Rack Enclosure */}
          <div
            style={{
              ...recessedBay,
              borderRadius: 6,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '2px 6px 6px',
                fontSize: 10,
                fontFamily: MONO,
                color: '#6b7280',
                letterSpacing: '0.08em',
                borderBottom: '1px solid #1f2228',
              }}
            >
              <span>RACK_01 // 42U</span>
              <span>PWR: NOMINAL</span>
            </div>

            {servers.map((srv, idx) => {
              const active = srv.id === selectedId;
              const unitLabel = `U${String(idx + 1).padStart(2, '0')}`;
              return (
                <motion.button
                  key={srv.id}
                  type="button"
                  onClick={() => setSelectedId(srv.id)}
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.99 }}
                  style={{
                    ...chassisBevel,
                    background: active ? '#22262e' : '#181a1e',
                    borderLeft: active ? '3px solid #f59e0b' : '1px solid #2a2d35',
                    borderRadius: 4,
                    padding: '10px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    textAlign: 'left',
                    color: '#f3f4f6',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <RackScrew />
                    <RackScrew />
                  </div>

                  <div
                    style={{
                      fontFamily: MONO,
                      fontSize: 10,
                      color: active ? '#f59e0b' : '#6b7280',
                      fontWeight: 700,
                      width: 24,
                    }}
                  >
                    {unitLabel}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Led color={active ? '#f59e0b' : '#10b981'} />
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: 13,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {srv.name}
                      </span>
                    </div>
                    <div
                      style={{
                        fontFamily: MONO,
                        fontSize: 10,
                        color: '#8b929e',
                        marginTop: 4,
                      }}
                    >
                      {srv.hostname || 'NO_IP'} · {srv.environment.toUpperCase()}
                    </div>
                  </div>

                  <div
                    style={{
                      fontFamily: MONO,
                      fontSize: 10,
                      color: '#9ca3af',
                      textAlign: 'right',
                    }}
                  >
                    <div>{srv.vms.length} VM</div>
                    <div>{srv.k8sClusters.length} K8S</div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Right: 3D Chassis Inspector */}
          {selected && (
            <motion.div
              key={selected.id}
              initial={{ opacity: 0, y: 8, rotateX: 2 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.22 }}
              style={{
                perspective: 1200,
              }}
            >
              <div
                style={{
                  ...chassisBevel,
                  borderRadius: 6,
                  padding: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 20,
                }}
              >
                {/* Chassis Faceplate Header */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    paddingBottom: 14,
                    borderBottom: '1px solid #262930',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Led color="#10b981" />
                      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, letterSpacing: '0.02em' }}>
                        {selected.name}
                      </h2>
                      <span
                        style={{
                          fontFamily: MONO,
                          fontSize: 10,
                          padding: '2px 8px',
                          borderRadius: 3,
                          background: '#262930',
                          color: '#f59e0b',
                          border: '1px solid #383c46',
                        }}
                      >
                        {selected.environment.toUpperCase()}
                      </span>
                    </div>
                    <div
                      style={{
                        fontFamily: MONO,
                        fontSize: 11,
                        color: '#8b929e',
                        marginTop: 6,
                      }}
                    >
                      HOST: {selected.hostname || 'UNASSIGNED'} · OS: {selected.os || 'UNSPECIFIED'} ·{' '}
                      LOC: {selected.location || 'LOCAL'} ({selected.provider || 'BARE_METAL'})
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDeleteServer(selected.id)}
                    style={{
                      background: '#251719',
                      color: '#fca5a5',
                      border: '1px solid #7f1d1d',
                      borderRadius: 4,
                      padding: '6px 12px',
                      fontSize: 11,
                      fontFamily: MONO,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    DECOMMISSION
                  </button>
                </div>

                {/* Hardware Module Slots */}
                <div>
                  <div
                    style={{
                      fontFamily: MONO,
                      fontSize: 10,
                      color: '#8b929e',
                      letterSpacing: '0.08em',
                      marginBottom: 8,
                    }}
                  >
                    CHASSIS HARDWARE MODULES
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                    {/* CPU Socket */}
                    <div style={{ ...recessedBay, borderRadius: 4, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 10, color: '#6b7280' }}>
                        <span>SLOT_CPU</span>
                        <Led color="#10b981" />
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 13, fontWeight: 700, marginTop: 8 }}>
                        {selected.cpuModel || 'GENERIC_CPU'}
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 11, color: '#f59e0b', marginTop: 2 }}>
                        {selected.cpuCores ? `${selected.cpuCores} CORES` : 'CORES N/A'}
                      </div>
                    </div>

                    {/* RAM DIMM Bays */}
                    <div style={{ ...recessedBay, borderRadius: 4, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 10, color: '#6b7280' }}>
                        <span>DIMM_BANK</span>
                        <Led color="#10b981" />
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 13, fontWeight: 700, marginTop: 8 }}>
                        {selected.ramGb ? `${selected.ramGb} GB` : '—'}
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
                        {selected.ramType || 'ECC_MEM'}
                      </div>
                    </div>

                    {/* Storage Drive Bay */}
                    <div style={{ ...recessedBay, borderRadius: 4, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 10, color: '#6b7280' }}>
                        <span>DRIVE_BAY_0</span>
                        <Led color="#f59e0b" />
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 13, fontWeight: 700, marginTop: 8 }}>
                        {selected.storageGb ? `${selected.storageGb} GB` : '—'}
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
                        {selected.storageType || 'NVMe'}
                      </div>
                    </div>

                    {/* PCIe GPU Slot */}
                    <div style={{ ...recessedBay, borderRadius: 4, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 10, color: '#6b7280' }}>
                        <span>PCIE_X16</span>
                        <Led color={selected.gpus.length > 0 ? '#10b981' : '#374151'} />
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 12, fontWeight: 700, marginTop: 8 }}>
                        {selected.gpus.length > 0
                          ? selected.gpus.map((g) => `${g.count}× ${g.model}`).join(', ')
                          : 'EMPTY_PLATE'}
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
                        {selected.gpus.length > 0 && selected.gpus[0].vramGb
                          ? `${selected.gpus[0].vramGb} GB VRAM`
                          : 'NO_ACCELERATOR'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Nested Virtualization: VMs */}
                <div style={{ ...recessedBay, borderRadius: 5, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: '#d1d5db' }}>
                      HYPERVISOR // VIRTUAL MACHINES ({selected.vms.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleAddQuickVm(selected.id)}
                      style={{
                        ...chassisBevel,
                        background: '#22252b',
                        color: '#f59e0b',
                        borderRadius: 4,
                        padding: '4px 10px',
                        fontSize: 11,
                        fontFamily: MONO,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      + MOUNT VM
                    </button>
                  </div>

                  {selected.vms.length === 0 ? (
                    <div style={{ fontFamily: MONO, fontSize: 11, color: '#6b7280' }}>
                      NO GUEST VMs ALLOCATED
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {selected.vms.map((vm) => (
                        <div
                          key={vm.id}
                          style={{
                            ...chassisBevel,
                            borderRadius: 4,
                            padding: '8px 12px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontFamily: MONO,
                            fontSize: 11,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Led color={vm.status === 'running' ? '#10b981' : '#f59e0b'} />
                            <strong style={{ color: '#f3f4f6' }}>{vm.name}</strong>
                            <span style={{ color: '#8b929e' }}>
                              {vm.vcpu}vCPU · {vm.ramGb}G · {vm.storageGb}G · {vm.os}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteVm(selected.id, vm.id)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#fca5a5',
                              fontFamily: MONO,
                              fontSize: 11,
                              cursor: 'pointer',
                            }}
                          >
                            EJECT
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Nested K8s Clusters */}
                <div style={{ ...recessedBay, borderRadius: 5, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: '#d1d5db' }}>
                      ORCHESTRATION // KUBERNETES NODES ({selected.k8sClusters.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleAddQuickK8s(selected.id)}
                      style={{
                        ...chassisBevel,
                        background: '#22252b',
                        color: '#10b981',
                        borderRadius: 4,
                        padding: '4px 10px',
                        fontSize: 11,
                        fontFamily: MONO,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      + LINK K8S
                    </button>
                  </div>

                  {selected.k8sClusters.length === 0 ? (
                    <div style={{ fontFamily: MONO, fontSize: 11, color: '#6b7280' }}>
                      NO KUBERNETES CLUSTERS LINKED
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {selected.k8sClusters.map((cl) => (
                        <div
                          key={cl.id}
                          style={{
                            ...chassisBevel,
                            borderRadius: 4,
                            padding: '8px 12px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontFamily: MONO,
                            fontSize: 11,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Led color={cl.status === 'active' ? '#10b981' : '#ef4444'} />
                            <strong style={{ color: '#f3f4f6' }}>{cl.name}</strong>
                            <span style={{ color: '#8b929e' }}>
                              v{cl.version} · ROLE: {cl.nodeRole.toUpperCase()}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteK8s(selected.id, cl.id)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#fca5a5',
                              fontFamily: MONO,
                              fontSize: 11,
                              cursor: 'pointer',
                            }}
                          >
                            UNLINK
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </div>
      )}

      <AddServerModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreate}
      />
    </div>
  );
}
