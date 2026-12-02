import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  AlertTriangle,
  Boxes,
  Check,
  ChevronDown,
  Copy,
  CopyPlus,
  Cpu,
  Download,
  Gauge,
  HardDrive,
  LogIn,
  MapPin,
  MemoryStick,
  Network,
  Pencil,
  Plus,
  Search,
  Server,
  Terminal,
  Trash,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import type {
  CreateK8sClusterInput,
  CreateServerInput,
  CreateVmInput,
  K8sClusterDto,
  ServerDto,
  UpdateServerInput,
  VirtualMachineDto,
} from '@atlas/shared';
import { api } from '../../api/client';
import { useAtlasStore } from '../../store/useAtlasStore';
import { serversApi } from './api';
import { ClusterDialog, VmDialog } from './GuestDialogs';
import { ServerFormDialog } from './ServerFormDialog';
import {
  duplicateInput,
  environmentsOf,
  envTone,
  filterAndSort,
  fleetTotals,
  formatGb,
  parseInventory,
  peakLoad,
  ratio,
  serverCapacity,
  serverTone,
  toCsv,
  toInventoryJson,
  usageTone,
  VM_STATUSES,
  type SortKey,
  type Usage,
} from './inventory';

type OpenDialog =
  | { kind: 'server'; server: ServerDto | null }
  | { kind: 'vm'; server: ServerDto; vm: VirtualMachineDto | null }
  | { kind: 'cluster'; server: ServerDto; cluster: K8sClusterDto | null };

function download(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function selectedFromUrl(): string | null {
  return new URLSearchParams(window.location.search).get('server');
}

/** Keeps the open server in the address bar, so a reload or a shared link lands on it. */
function writeSelectedToUrl(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('server', id);
  else url.searchParams.delete('server');
  window.history.replaceState(window.history.state, '', url);
}

function EnvBadge({ env }: { env: string }) {
  return <span className={`sv-env sv-env-${envTone(env)}`}>{env}</span>;
}

function UsageBar({ label, icon, usage, kind }: { label: string; icon: ReactNode; usage: Usage; kind: 'cpu' | 'ram' | 'disk' }) {
  const r = ratio(usage);
  const tone = usageTone(r, kind);
  const unit = kind === 'cpu' ? 'cores' : 'gb';
  const fmt = (v: number) => (unit === 'gb' ? formatGb(v) : `${v}`);
  const over = r !== null && r > 1;
  return (
    <div className={`sv-usage tone-${tone}`}>
      <div className="sv-usage-head">
        <span className="sv-usage-label">
          {icon}
          {label}
        </span>
        <span className="sv-usage-value tabular">
          {usage.total === null ? (
            <>{fmt(usage.used)} allocated · total not set</>
          ) : (
            <>
              {fmt(usage.used)} / {fmt(usage.total)}
              {unit === 'cores' ? ' vCPU' : ''}
              <strong>{Math.round((r ?? 0) * 100)}%</strong>
            </>
          )}
        </span>
      </div>
      <div className={`sv-bar tone-${tone}`} aria-hidden="true">
        <span style={{ width: `${Math.min((r ?? 0) * 100, 100)}%` }} />
      </div>
      {over && (
        <span className={`sv-usage-warn tone-${tone}`}>
          <AlertTriangle size={12} aria-hidden="true" />
          {kind === 'cpu'
            ? `${(r ?? 0).toFixed(1)}:1 vCPU to cores, fine unless the guests are busy`
            : `Overcommitted by ${fmt(usage.used - (usage.total ?? 0))}`}
        </span>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, sub }: { icon: ReactNode; label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="sv-stat">
      <span className="sv-stat-icon" aria-hidden="true">
        {icon}
      </span>
      <div>
        <div className="sv-stat-label">{label}</div>
        <div className="sv-stat-value tabular">{value}</div>
        {sub && <div className="sv-stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

function CopyButton({ text, label, children }: { text: string; label: string; children?: ReactNode }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={children ? 'btn btn-outline btn-sm' : 'icon-btn'}
      title={label}
      aria-label={label}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          window.setTimeout(() => setDone(false), 1400);
        });
      }}
    >
      {done ? <Check size={14} /> : children ? <Terminal size={14} /> : <Copy size={14} />}
      {children}
    </button>
  );
}

export default function ServersPage() {
  const user = useAtlasStore((s) => s.user);
  const authLoaded = useAtlasStore((s) => s.authLoaded);
  const [servers, setServers] = useState<ServerDto[]>([]);
  const [selectedId, setSelectedIdState] = useState<string | null>(selectedFromUrl);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [query, setQuery] = useState('');
  const [environment, setEnvironment] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>('recent');
  const [exportOpen, setExportOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const setSelectedId = useCallback((id: string | null) => {
    setSelectedIdState(id);
    writeSelectedToUrl(id);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!exportOpen) return;
    const close = () => setExportOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [exportOpen]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setServers(await serversApi.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your servers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoaded) return;
    if (!user) {
      setLoading(false);
      return;
    }
    void load();
  }, [authLoaded, user, load]);

  const visible = useMemo(() => filterAndSort(servers, { query, environment, sort }), [servers, query, environment, sort]);
  const environments = useMemo(() => environmentsOf(servers), [servers]);
  const totals = useMemo(() => fleetTotals(servers), [servers]);
  // A server hidden by the search or filter gives way to the first one still listed.
  const selected = visible.find((s) => s.id === selectedId) ?? visible[0] ?? null;

  const patchServer = (id: string, fn: (s: ServerDto) => ServerDto) =>
    setServers((list) => list.map((s) => (s.id === id ? fn(s) : s)));

  /** Runs a change and reports a failure in the toast instead of throwing. */
  const attempt = async (fn: () => Promise<void>, failure: string) => {
    try {
      await fn();
    } catch (err) {
      setToast(err instanceof Error ? `${failure}: ${err.message}` : failure);
    }
  };

  const createServer = async (input: CreateServerInput) => {
    const created = await serversApi.create(input);
    setServers((list) => [created, ...list]);
    setSelectedId(created.id);
    setToast(`Added ${created.name}`);
  };

  const updateServer = async (id: string, input: UpdateServerInput) => {
    const updated = await serversApi.update(id, input);
    patchServer(id, () => updated);
    setToast('Changes saved');
  };

  const deleteServer = (s: ServerDto) => {
    const guests = [
      s.vms.length ? `${s.vms.length} VM${s.vms.length > 1 ? 's' : ''}` : '',
      s.k8sClusters.length ? `${s.k8sClusters.length} cluster${s.k8sClusters.length > 1 ? 's' : ''}` : '',
    ].filter(Boolean);
    const extra = guests.length ? ` Its ${guests.join(' and ')} will be removed too.` : '';
    if (!window.confirm(`Delete ${s.name}?${extra} This cannot be undone.`)) return;
    void attempt(async () => {
      await serversApi.remove(s.id);
      setServers((list) => list.filter((x) => x.id !== s.id));
      if (selectedId === s.id) setSelectedId(null);
      setToast(`Deleted ${s.name}`);
    }, 'Could not delete the server');
  };

  const duplicateServer = (s: ServerDto) =>
    void attempt(
      () => createServer(duplicateInput(s, servers.map((x) => x.name))),
      'Could not duplicate the server',
    );

  const saveVm = async (server: ServerDto, vm: VirtualMachineDto | null, input: CreateVmInput) => {
    if (vm) {
      const updated = await serversApi.updateVm(server.id, vm.id, input);
      patchServer(server.id, (s) => ({ ...s, vms: s.vms.map((v) => (v.id === vm.id ? updated : v)) }));
    } else {
      const created = await serversApi.addVm(server.id, input);
      patchServer(server.id, (s) => ({ ...s, vms: [...s.vms, created] }));
    }
  };

  const setVmStatus = (server: ServerDto, vm: VirtualMachineDto, status: VirtualMachineDto['status']) =>
    void attempt(async () => {
      const updated = await serversApi.updateVm(server.id, vm.id, { status });
      patchServer(server.id, (s) => ({ ...s, vms: s.vms.map((v) => (v.id === vm.id ? updated : v)) }));
    }, 'Could not change the VM status');

  const deleteVm = (server: ServerDto, vm: VirtualMachineDto) => {
    const pinned = server.k8sClusters.filter((k) => k.vmId === vm.id).map((k) => k.name);
    const extra = pinned.length ? ` ${pinned.join(', ')} will no longer be pinned to it.` : '';
    if (!window.confirm(`Delete VM ${vm.name}?${extra}`)) return;
    void attempt(async () => {
      await serversApi.deleteVm(server.id, vm.id);
      patchServer(server.id, (s) => ({
        ...s,
        vms: s.vms.filter((v) => v.id !== vm.id),
        k8sClusters: s.k8sClusters.map((k) => (k.vmId === vm.id ? { ...k, vmId: null } : k)),
      }));
    }, 'Could not delete the VM');
  };

  const saveCluster = async (server: ServerDto, cluster: K8sClusterDto | null, input: CreateK8sClusterInput) => {
    if (cluster) {
      const updated = await serversApi.updateK8sCluster(server.id, cluster.id, input);
      patchServer(server.id, (s) => ({ ...s, k8sClusters: s.k8sClusters.map((k) => (k.id === cluster.id ? updated : k)) }));
    } else {
      const created = await serversApi.addK8sCluster(server.id, input);
      patchServer(server.id, (s) => ({ ...s, k8sClusters: [...s.k8sClusters, created] }));
    }
  };

  const deleteCluster = (server: ServerDto, cluster: K8sClusterDto) => {
    if (!window.confirm(`Remove cluster ${cluster.name} from ${server.name}?`)) return;
    void attempt(async () => {
      await serversApi.deleteK8sCluster(server.id, cluster.id);
      patchServer(server.id, (s) => ({ ...s, k8sClusters: s.k8sClusters.filter((k) => k.id !== cluster.id) }));
    }, 'Could not remove the cluster');
  };

  const exportAs = (format: 'json' | 'csv') => {
    const stamp = new Date().toISOString().slice(0, 10);
    // Exports what the list shows, so a search or filter narrows the file too.
    const list = visible.length ? visible : servers;
    if (format === 'json') download(toInventoryJson(list), `servers-${stamp}.json`, 'application/json');
    else download(toCsv(list), `servers-${stamp}.csv`, 'text/csv;charset=utf-8');
    setToast(`Exported ${list.length} server${list.length === 1 ? '' : 's'}`);
  };

  const importFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const { servers: parsed, errors } = parseInventory(await file.text());
    if (parsed.length === 0) {
      setToast(errors[0] ?? 'Nothing to import');
      return;
    }
    const skipped = errors.length
      ? `\n\n${errors.length} entr${errors.length === 1 ? 'y is' : 'ies are'} invalid and will be skipped:\n${errors.slice(0, 5).join('\n')}`
      : '';
    if (!window.confirm(`Import ${parsed.length} server${parsed.length === 1 ? '' : 's'} from ${file.name}?${skipped}`)) return;
    let ok = 0;
    for (const input of parsed) {
      try {
        const created = await serversApi.create(input);
        setServers((list) => [created, ...list]);
        ok++;
      } catch {
        // Counted below; one bad server does not stop the rest.
      }
    }
    setToast(ok === parsed.length ? `Imported ${ok} server${ok === 1 ? '' : 's'}` : `Imported ${ok} of ${parsed.length} servers`);
  };

  const fileInputEl = (
    <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => void importFile(e)} />
  );

  if (authLoaded && !user) {
    return (
      <div className="servers-page">
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden="true">
            <Server size={20} />
          </span>
          <h1>Sign in to manage your servers</h1>
          <p>
            Keep an inventory of your own machines, the VMs on them and the Kubernetes clusters they run, and see at a
            glance how much of each machine is already handed out. Your servers are private to your account.
          </p>
          <a className="btn btn-primary" href={api.auth.getGoogleLoginUrl()}>
            <LogIn size={16} aria-hidden="true" />
            Sign In with Google
          </a>
        </div>
      </div>
    );
  }

  const fleetCpu = totals.cores ? Math.round((totals.vcpuAllocated / totals.cores) * 100) : null;
  const fleetRam = totals.ramGb ? Math.round((totals.ramAllocated / totals.ramGb) * 100) : null;

  return (
    <div className="servers-page">
      {fileInputEl}
      <header className="page-head">
        <div>
          <h1>Servers</h1>
          <p className="page-head-meta">Your machines, the VMs on them and the clusters they run.</p>
        </div>
        <div className="sv-head-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => fileInput.current?.click()}>
            <Upload size={14} aria-hidden="true" />
            Import
          </button>
          <div className="sv-menu-wrap">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={servers.length === 0}
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              onClick={(e) => {
                e.stopPropagation();
                setExportOpen((o) => !o);
              }}
            >
              <Download size={14} aria-hidden="true" />
              Export
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            {exportOpen && (
              <div className="sv-menu" role="menu">
                <button type="button" role="menuitem" onClick={() => exportAs('json')}>
                  JSON <span>re-importable</span>
                </button>
                <button type="button" role="menuitem" onClick={() => exportAs('csv')}>
                  CSV <span>for spreadsheets</span>
                </button>
              </div>
            )}
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setDialog({ kind: 'server', server: null })}>
            <Plus size={15} aria-hidden="true" />
            Add server
          </button>
        </div>
      </header>

      {error && (
        <div className="alert alert-error sv-alert" role="alert">
          {error}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}

      {servers.length > 0 && (
        <section className="sv-stats" aria-label="Fleet overview">
          <StatCard
            icon={<Server size={16} />}
            label="Servers"
            value={totals.servers}
            sub={`${totals.environments} environment${totals.environments === 1 ? '' : 's'}${totals.gpus ? ` · ${totals.gpus} GPU${totals.gpus === 1 ? '' : 's'}` : ''}`}
          />
          <StatCard icon={<Boxes size={16} />} label="Virtual machines" value={totals.vms} sub={`${totals.vmsRunning} running`} />
          <StatCard
            icon={<Network size={16} />}
            label="Kubernetes clusters"
            value={totals.clusters}
            sub={totals.clusters ? `${totals.clustersHealthy} healthy` : 'none yet'}
          />
          <StatCard
            icon={<Gauge size={16} />}
            label="Allocated"
            value={
              <>
                {fleetCpu ?? '—'}
                <small>% CPU</small> {fleetRam ?? '—'}
                <small>% RAM</small>
              </>
            }
            sub={`${totals.cores} cores · ${formatGb(totals.ramGb)} RAM · ${formatGb(totals.storageGb)} disk`}
          />
        </section>
      )}

      {loading ? (
        <div className="sv-skeleton" aria-busy="true" aria-label="Loading servers">
          <span />
          <span />
          <span />
        </div>
      ) : servers.length === 0 && !error ? (
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden="true">
            <Server size={20} />
          </span>
          <h2>No servers yet</h2>
          <p>Add your first machine to track its hardware, the VMs on it and how much capacity is left, or import an inventory file.</p>
          <div className="sv-head-actions">
            <button type="button" className="btn btn-outline" onClick={() => fileInput.current?.click()}>
              <Upload size={16} aria-hidden="true" />
              Import JSON
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: 'server', server: null })}>
              <Plus size={16} aria-hidden="true" />
              Add server
            </button>
          </div>
        </div>
      ) : servers.length > 0 ? (
        <div className="servers-grid">
          <aside className="sv-list-col" aria-label="Server list">
            <div className="sv-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, IP, VM, tag…"
                aria-label="Search servers"
              />
              {query && (
                <button type="button" className="icon-btn" onClick={() => setQuery('')} aria-label="Clear search">
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="sv-filters">
              <div className="sv-chips" role="group" aria-label="Environment">
                <button type="button" className={environment === null ? 'is-on' : ''} onClick={() => setEnvironment(null)}>
                  All
                </button>
                {environments.map((env) => (
                  <button
                    key={env}
                    type="button"
                    className={environment === env ? 'is-on' : ''}
                    onClick={() => setEnvironment(environment === env ? null : env)}
                  >
                    {env}
                  </button>
                ))}
              </div>
              <select className="sv-sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort servers">
                <option value="recent">Newest</option>
                <option value="name">Name</option>
                <option value="load">Busiest</option>
              </select>
            </div>

            {visible.length === 0 ? (
              <p className="sv-none">No server matches. Try another word or environment.</p>
            ) : (
              <ul className="sv-list">
                {visible.map((s) => {
                  const load = peakLoad(s);
                  const tone = serverTone(s);
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        className={`sv-item${s.id === selected?.id ? ' is-active' : ''}`}
                        onClick={() => setSelectedId(s.id)}
                        aria-current={s.id === selected?.id || undefined}
                      >
                        <span className="sv-item-top">
                          <span className="sv-item-name">{s.name}</span>
                          <EnvBadge env={s.environment} />
                        </span>
                        <span className="sv-item-host">{s.hostname || 'no hostname'}</span>
                        <span className="sv-item-meta">
                          <span>{s.vms.length} VM</span>
                          <span>{s.k8sClusters.length} K8s</span>
                          {s.gpus.length > 0 && (
                            <span>
                              <Zap size={11} aria-hidden="true" /> GPU
                            </span>
                          )}
                          <span className={`sv-item-load tone-${tone}`} title="Busiest of CPU and memory">
                            {load === null ? '—' : `${Math.round(load * 100)}%`}
                          </span>
                        </span>
                        <span className={`sv-bar thin tone-${tone}`} aria-hidden="true">
                          <span style={{ width: `${Math.min((load ?? 0) * 100, 100)}%` }} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {selected && (
            <ServerDetail
              key={selected.id}
              server={selected}
              onEdit={() => setDialog({ kind: 'server', server: selected })}
              onDuplicate={() => duplicateServer(selected)}
              onDelete={() => deleteServer(selected)}
              onAddVm={() => setDialog({ kind: 'vm', server: selected, vm: null })}
              onEditVm={(vm) => setDialog({ kind: 'vm', server: selected, vm })}
              onDeleteVm={(vm) => deleteVm(selected, vm)}
              onVmStatus={(vm, status) => setVmStatus(selected, vm, status)}
              onAddCluster={() => setDialog({ kind: 'cluster', server: selected, cluster: null })}
              onEditCluster={(cluster) => setDialog({ kind: 'cluster', server: selected, cluster })}
              onDeleteCluster={(cluster) => deleteCluster(selected, cluster)}
            />
          )}
        </div>
      ) : null}

      {dialog?.kind === 'server' && (
        <ServerFormDialog server={dialog.server} onClose={() => setDialog(null)} onCreate={createServer} onUpdate={updateServer} />
      )}
      {dialog?.kind === 'vm' && (
        <VmDialog
          serverName={dialog.server.name}
          vm={dialog.vm}
          free={freeFor(dialog.server, dialog.vm)}
          onClose={() => setDialog(null)}
          onSave={(input) => saveVm(dialog.server, dialog.vm, input)}
        />
      )}
      {dialog?.kind === 'cluster' && (
        <ClusterDialog
          serverName={dialog.server.name}
          cluster={dialog.cluster}
          vms={dialog.server.vms}
          onClose={() => setDialog(null)}
          onSave={(input) => saveCluster(dialog.server, dialog.cluster, input)}
        />
      )}

      {toast && (
        <div className="sv-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

/** What is left on the host for a new VM, or for this VM when editing it (its own share counts as free). */
function freeFor(server: ServerDto, vm: VirtualMachineDto | null) {
  const c = serverCapacity(server);
  const holds = vm && vm.status !== 'stopped' ? vm : null;
  const left = (u: Usage, own: number) => (u.total === null ? null : u.total - u.used + own);
  return {
    cpu: left(c.cpu, holds?.vcpu ?? 0),
    ram: left(c.ram, holds?.ramGb ?? 0),
    disk: left(c.disk, vm?.storageGb ?? 0),
  };
}

interface ServerDetailProps {
  server: ServerDto;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAddVm: () => void;
  onEditVm: (vm: VirtualMachineDto) => void;
  onDeleteVm: (vm: VirtualMachineDto) => void;
  onVmStatus: (vm: VirtualMachineDto, status: VirtualMachineDto['status']) => void;
  onAddCluster: () => void;
  onEditCluster: (cluster: K8sClusterDto) => void;
  onDeleteCluster: (cluster: K8sClusterDto) => void;
}

function ServerDetail({
  server: s,
  onEdit,
  onDuplicate,
  onDelete,
  onAddVm,
  onEditVm,
  onDeleteVm,
  onVmStatus,
  onAddCluster,
  onEditCluster,
  onDeleteCluster,
}: ServerDetailProps) {
  const cap = serverCapacity(s);
  const vmName = (id: string | null | undefined) => s.vms.find((v) => v.id === id)?.name;
  const specs: { icon: ReactNode; label: string; value: string; sub?: string | null }[] = [
    { icon: <Cpu size={14} />, label: 'CPU', value: s.cpuCores ? `${s.cpuCores} cores` : '—', sub: s.cpuModel },
    { icon: <MemoryStick size={14} />, label: 'Memory', value: formatGb(s.ramGb), sub: s.ramType },
    { icon: <HardDrive size={14} />, label: 'Storage', value: formatGb(s.storageGb), sub: s.storageType },
    {
      icon: <Zap size={14} />,
      label: 'GPU',
      value: s.gpus.length ? s.gpus.map((g) => `${g.count}× ${g.model}`).join(', ') : 'None',
      sub: s.gpus.some((g) => g.vramGb)
        ? s.gpus
            .map((g) => (g.vramGb ? `${g.vramGb} GB VRAM` : ''))
            .filter(Boolean)
            .join(', ')
        : null,
    },
    { icon: <Network size={14} />, label: 'Network', value: s.networkSpeed || '—' },
    { icon: <MapPin size={14} />, label: 'Location', value: s.location || '—', sub: s.provider },
  ];

  return (
    <section className="sv-detail" aria-label={s.name}>
      <header className="sv-detail-head">
        <div className="sv-detail-title">
          <div className="sv-detail-name">
            <h2>{s.name}</h2>
            <EnvBadge env={s.environment} />
          </div>
          <div className="sv-detail-sub">
            {s.hostname ? (
              <span className="sv-host">
                <code>{s.hostname}</code>
                <CopyButton text={s.hostname} label="Copy hostname" />
              </span>
            ) : (
              <span className="sv-muted">No hostname</span>
            )}
            {s.os && <span className="sv-muted">{s.os}</span>}
          </div>
          {s.tags.length > 0 && (
            <div className="sv-tags">
              {s.tags.map((t) => (
                <span key={t} className="badge badge-secondary">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="sv-detail-actions">
          {s.hostname && (
            <CopyButton text={`ssh ${s.hostname}`} label="Copy SSH command">
              SSH
            </CopyButton>
          )}
          <button type="button" className="btn btn-outline btn-sm" onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" />
            Edit
          </button>
          <button type="button" className="btn btn-outline btn-sm sv-square" onClick={onDuplicate} title="Duplicate" aria-label="Duplicate server">
            <CopyPlus size={14} />
          </button>
          <button type="button" className="btn btn-outline btn-sm sv-square is-danger" onClick={onDelete} title="Delete" aria-label="Delete server">
            <Trash size={14} />
          </button>
        </div>
      </header>

      <div className="sv-specs">
        {specs.map((sp) => (
          <div className="sv-spec" key={sp.label}>
            <span className="sv-spec-label">
              {sp.icon}
              {sp.label}
            </span>
            <span className="sv-spec-value">{sp.value}</span>
            {sp.sub && <span className="sv-spec-sub">{sp.sub}</span>}
          </div>
        ))}
      </div>

      <div className="sv-block">
        <div className="sv-block-head">
          <h3>Capacity</h3>
          <span className="sv-muted">Stopped VMs give back CPU and memory, not disk.</span>
        </div>
        <div className="sv-usages">
          <UsageBar label="CPU" icon={<Cpu size={13} aria-hidden="true" />} usage={cap.cpu} kind="cpu" />
          <UsageBar label="Memory" icon={<MemoryStick size={13} aria-hidden="true" />} usage={cap.ram} kind="ram" />
          <UsageBar label="Disk" icon={<HardDrive size={13} aria-hidden="true" />} usage={cap.disk} kind="disk" />
        </div>
      </div>

      <div className="sv-block">
        <div className="sv-block-head">
          <h3>
            Virtual machines <span className="sv-count">{s.vms.length}</span>
          </h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onAddVm}>
            <Plus size={14} aria-hidden="true" />
            Add VM
          </button>
        </div>
        {s.vms.length === 0 ? (
          <p className="sv-empty-row">No VMs on this machine yet.</p>
        ) : (
          <div className="sv-table-wrap">
            <table className="sv-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Resources</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {s.vms.map((vm) => (
                  <tr key={vm.id}>
                    <td>
                      <div className="sv-cell-name">{vm.name}</div>
                      <div className="sv-cell-sub">
                        {vm.ipAddress && <code>{vm.ipAddress}</code>}
                        {vm.ipAddress && vm.os && ' · '}
                        {vm.os}
                      </div>
                      {vm.notes && <div className="sv-cell-note">{vm.notes}</div>}
                    </td>
                    <td>
                      <select
                        className={`sv-status status-${vm.status}`}
                        value={vm.status}
                        onChange={(e) => onVmStatus(vm, e.target.value as VirtualMachineDto['status'])}
                        aria-label={`Status of ${vm.name}`}
                      >
                        {VM_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="tabular sv-nowrap">
                      {vm.vcpu} vCPU · {formatGb(vm.ramGb)} · {formatGb(vm.storageGb)}
                    </td>
                    <td>
                      <div className="sv-row-actions">
                        {vm.ipAddress && <CopyButton text={vm.ipAddress} label={`Copy IP of ${vm.name}`} />}
                        <button type="button" className="icon-btn" onClick={() => onEditVm(vm)} aria-label={`Edit ${vm.name}`} title="Edit">
                          <Pencil size={14} />
                        </button>
                        <button type="button" className="icon-btn danger" onClick={() => onDeleteVm(vm)} aria-label={`Delete ${vm.name}`} title="Delete">
                          <Trash size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="sv-block">
        <div className="sv-block-head">
          <h3>
            Kubernetes <span className="sv-count">{s.k8sClusters.length}</span>
          </h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onAddCluster}>
            <Plus size={14} aria-hidden="true" />
            Add cluster
          </button>
        </div>
        {s.k8sClusters.length === 0 ? (
          <p className="sv-empty-row">This machine is not part of a Kubernetes cluster.</p>
        ) : (
          <ul className="sv-clusters">
            {s.k8sClusters.map((k) => (
              <li key={k.id} className="sv-cluster">
                <span className={`sv-dot status-${k.status}`} title={k.status} aria-hidden="true" />
                <div className="sv-cluster-main">
                  <div className="sv-cell-name">
                    {k.name} <span className="sv-muted">v{k.version}</span>
                  </div>
                  <div className="sv-cell-sub">
                    {k.nodeRole} · {k.status} · {vmName(k.vmId) ? `on VM ${vmName(k.vmId)}` : 'on the host'}
                    {k.podCidr && (
                      <>
                        {' · '}
                        <code>{k.podCidr}</code>
                      </>
                    )}
                  </div>
                </div>
                <div className="sv-row-actions">
                  <button type="button" className="icon-btn" onClick={() => onEditCluster(k)} aria-label={`Edit ${k.name}`} title="Edit">
                    <Pencil size={14} />
                  </button>
                  <button type="button" className="icon-btn danger" onClick={() => onDeleteCluster(k)} aria-label={`Remove ${k.name}`} title="Remove">
                    <Trash size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {s.metadata.length > 0 && (
        <div className="sv-block">
          <div className="sv-block-head">
            <h3>Notes &amp; labels</h3>
          </div>
          <dl className="sv-kv">
            {s.metadata.map((m, i) => (
              <div key={`${m.key}-${i}`}>
                <dt>{m.key}</dt>
                <dd>{m.value || '—'}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <footer className="sv-detail-foot">
        Added {new Date(s.createdAt).toLocaleDateString()} · updated {new Date(s.updatedAt).toLocaleString()}
      </footer>
    </section>
  );
}
