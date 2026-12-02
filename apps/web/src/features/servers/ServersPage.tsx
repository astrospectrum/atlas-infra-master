import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { CreateServerInput, ServerDto } from '@atlas/shared';
import { AddServerModal } from './AddServerModal';
import { serversApi } from './api';
import { useAtlasStore } from '../../store/useAtlasStore';
import { LogIn, Plus, Server } from 'lucide-react';
import { api } from '../../api/client';

const MONO = 'var(--font-mono)';

const chassisBevel: React.CSSProperties = {
  background: 'var(--bg-card)',
  border: '1px solid var(--border)',
  boxShadow: 'var(--shadow-xs)',
};

const recessedBay: React.CSSProperties = {
  background: 'var(--bg-canvas)',
  border: '1px solid var(--border)',
};

function Led({ color = 'var(--status-ok)', pulse = false }: { color?: string; pulse?: boolean }) {
  return (
    <span
      style={{
        display: 'inline-block',
        width: 8,
        height: 8,
        borderRadius: '50%',
        background: color,
        animation: pulse ? 'pulse 2s infinite' : undefined,
        flexShrink: 0,
      }}
    />
  );
}

export default function ServersPage() {
  const user = useAtlasStore((s) => s.user);
  const authLoaded = useAtlasStore((s) => s.authLoaded);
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
    if (!user) {
      setLoading(false);
      return;
    }
    void loadServers();
  }, [loadServers, user]);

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

  if (authLoaded && !user) {
    return (
      <div className="servers-page">
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden="true">
            <Server size={20} />
          </span>
          <h1>Sign in to manage your servers</h1>
          <p>
            Keep an inventory of your own machines, the VMs on them and the Kubernetes clusters they run.
            Your servers are private to your account.
          </p>
          <a className="btn btn-primary" href={api.auth.getGoogleLoginUrl()}>
            <LogIn size={16} aria-hidden="true" />
            Sign In with Google
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="servers-page">
      <header className="page-head">
        <div>
          <h1>Servers</h1>
          <p className="page-head-meta">
            {servers.length} servers · {servers.reduce((a, s) => a + s.vms.length, 0)} VMs ·{' '}
            {servers.reduce((a, s) => a + s.k8sClusters.length, 0)} Kubernetes clusters
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={16} aria-hidden="true" />
          Add Server
        </button>
      </header>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <p className="page-head-meta">Loading servers…</p>
      ) : servers.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden="true">
            <Server size={20} />
          </span>
          <h2>No servers yet</h2>
          <p>Add your first server to track its hardware, VMs and clusters.</p>
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} aria-hidden="true" />
            Add Server
          </button>
        </div>
      ) : (
        <div className="servers-grid">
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
                color: 'var(--ink-muted)',
                letterSpacing: '0.08em',
                borderBottom: '1px solid var(--border)',
              }}
            >
              <span>Servers</span>
              <span>{servers.length} total</span>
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
                    background: active ? 'var(--bg-inset)' : 'var(--bg-card)',
                    borderLeft: active ? '3px solid var(--signal-accent)' : '1px solid var(--border)',
                    borderRadius: 4,
                    padding: '10px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    textAlign: 'left',
                    color: 'var(--ink-primary)',
                    cursor: 'pointer',
                  }}
                >

                  <div
                    style={{
                      fontFamily: MONO,
                      fontSize: 10,
                      color: active ? 'var(--signal-accent)' : 'var(--ink-muted)',
                      fontWeight: 700,
                      width: 24,
                    }}
                  >
                    {unitLabel}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Led color={active ? 'var(--signal-accent)' : 'var(--status-ok)'} />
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
                        color: 'var(--ink-muted)',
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
                      color: 'var(--ink-muted)',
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
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Led color="var(--status-ok)" />
                      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, letterSpacing: '0.02em' }}>
                        {selected.name}
                      </h2>
                      <span
                        style={{
                          fontFamily: MONO,
                          fontSize: 10,
                          padding: '2px 8px',
                          borderRadius: 3,
                          background: 'var(--border)',
                          color: 'var(--signal-accent)',
                          border: '1px solid var(--border-strong)',
                        }}
                      >
                        {selected.environment.toUpperCase()}
                      </span>
                    </div>
                    <div
                      style={{
                        fontFamily: MONO,
                        fontSize: 11,
                        color: 'var(--ink-muted)',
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
                      background: 'var(--status-bad-bg)',
                      color: 'var(--status-bad)',
                      border: '1px solid var(--status-bad-border)',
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
                      color: 'var(--ink-muted)',
                      letterSpacing: '0.08em',
                      marginBottom: 8,
                    }}
                  >
                    CHASSIS HARDWARE MODULES
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                    {/* CPU Socket */}
                    <div style={{ ...recessedBay, borderRadius: 4, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 10, color: 'var(--ink-muted)' }}>
                        <span>SLOT_CPU</span>
                        <Led color="var(--status-ok)" />
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 13, fontWeight: 700, marginTop: 8 }}>
                        {selected.cpuModel || 'GENERIC_CPU'}
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 11, color: 'var(--signal-accent)', marginTop: 2 }}>
                        {selected.cpuCores ? `${selected.cpuCores} CORES` : 'CORES N/A'}
                      </div>
                    </div>

                    {/* RAM DIMM Bays */}
                    <div style={{ ...recessedBay, borderRadius: 4, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 10, color: 'var(--ink-muted)' }}>
                        <span>DIMM_BANK</span>
                        <Led color="var(--status-ok)" />
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 13, fontWeight: 700, marginTop: 8 }}>
                        {selected.ramGb ? `${selected.ramGb} GB` : '—'}
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>
                        {selected.ramType || 'ECC_MEM'}
                      </div>
                    </div>

                    {/* Storage Drive Bay */}
                    <div style={{ ...recessedBay, borderRadius: 4, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 10, color: 'var(--ink-muted)' }}>
                        <span>DRIVE_BAY_0</span>
                        <Led color="var(--signal-accent)" />
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 13, fontWeight: 700, marginTop: 8 }}>
                        {selected.storageGb ? `${selected.storageGb} GB` : '—'}
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>
                        {selected.storageType || 'NVMe'}
                      </div>
                    </div>

                    {/* PCIe GPU Slot */}
                    <div style={{ ...recessedBay, borderRadius: 4, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 10, color: 'var(--ink-muted)' }}>
                        <span>PCIE_X16</span>
                        <Led color={selected.gpus.length > 0 ? 'var(--status-ok)' : 'var(--border)'} />
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 12, fontWeight: 700, marginTop: 8 }}>
                        {selected.gpus.length > 0
                          ? selected.gpus.map((g) => `${g.count}× ${g.model}`).join(', ')
                          : 'EMPTY_PLATE'}
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>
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
                    <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: 'var(--ink-primary)' }}>
                      HYPERVISOR // VIRTUAL MACHINES ({selected.vms.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleAddQuickVm(selected.id)}
                      style={{
                        ...chassisBevel,
                        background: 'var(--bg-inset)',
                        color: 'var(--signal-accent)',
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
                    <div style={{ fontFamily: MONO, fontSize: 11, color: 'var(--ink-muted)' }}>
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
                            <Led color={vm.status === 'running' ? 'var(--status-ok)' : 'var(--signal-accent)'} />
                            <strong style={{ color: 'var(--ink-primary)' }}>{vm.name}</strong>
                            <span style={{ color: 'var(--ink-muted)' }}>
                              {vm.vcpu}vCPU · {vm.ramGb}G · {vm.storageGb}G · {vm.os}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteVm(selected.id, vm.id)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--status-bad)',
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
                    <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: 'var(--ink-primary)' }}>
                      ORCHESTRATION // KUBERNETES NODES ({selected.k8sClusters.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleAddQuickK8s(selected.id)}
                      style={{
                        ...chassisBevel,
                        background: 'var(--bg-inset)',
                        color: 'var(--status-ok)',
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
                    <div style={{ fontFamily: MONO, fontSize: 11, color: 'var(--ink-muted)' }}>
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
                            <Led color={cl.status === 'active' ? 'var(--status-ok)' : 'var(--status-bad)'} />
                            <strong style={{ color: 'var(--ink-primary)' }}>{cl.name}</strong>
                            <span style={{ color: 'var(--ink-muted)' }}>
                              v{cl.version} · ROLE: {cl.nodeRole.toUpperCase()}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteK8s(selected.id, cl.id)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--status-bad)',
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
