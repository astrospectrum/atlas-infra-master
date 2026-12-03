import { useState, type FormEvent } from 'react';
import { Plus, Trash } from 'lucide-react';
import {
  CreateServerSchema,
  UpdateServerSchema,
  type CreateServerInput,
  type GpuSpec,
  type MetadataEntry,
  type ServerDto,
  type UpdateServerInput,
} from '@atlas/shared';
import { Dialog, Field } from '../../ui/Dialog';
import { ENVIRONMENT_PRESETS, STORAGE_TYPES } from './inventory';

type StorageType = (typeof STORAGE_TYPES)[number];

interface ServerFormDialogProps {
  /** Editing this server; a new one is created when absent. */
  server?: ServerDto | null;
  onClose: () => void;
  onCreate: (input: CreateServerInput) => Promise<void>;
  onUpdate: (id: string, input: UpdateServerInput) => Promise<void>;
}

interface GpuRow {
  model: string;
  vramGb: string;
  count: string;
}

const str = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v));
const textOrNull = (v: string) => v.trim() || null;
const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v));

export function ServerFormDialog({ server, onClose, onCreate, onUpdate }: ServerFormDialogProps) {
  const editing = Boolean(server);
  const [name, setName] = useState(server?.name ?? '');
  const [hostname, setHostname] = useState(str(server?.hostname));
  const [environment, setEnvironment] = useState(server?.environment ?? 'Production');
  const [os, setOs] = useState(server ? str(server.os) : 'Ubuntu 24.04 LTS');
  const [tags, setTags] = useState(server?.tags.join(', ') ?? '');

  const [cpuModel, setCpuModel] = useState(str(server?.cpuModel));
  const [cpuCores, setCpuCores] = useState(str(server?.cpuCores));
  const [ramGb, setRamGb] = useState(str(server?.ramGb));
  const [ramType, setRamType] = useState(server ? str(server.ramType) : 'DDR5');
  const [storageGb, setStorageGb] = useState(str(server?.storageGb));
  const [storageType, setStorageType] = useState<StorageType | ''>(
    server ? ((server.storageType as StorageType | null) ?? '') : 'NVMe',
  );
  const [networkSpeed, setNetworkSpeed] = useState(str(server?.networkSpeed));
  const [location, setLocation] = useState(str(server?.location));
  const [provider, setProvider] = useState(str(server?.provider));

  const [gpus, setGpus] = useState<GpuRow[]>(
    (server?.gpus ?? []).map((g) => ({ model: g.model, vramGb: str(g.vramGb), count: str(g.count) })),
  );
  const [metadata, setMetadata] = useState<MetadataEntry[]>(server?.metadata.map((m) => ({ ...m })) ?? []);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const gpuList: GpuSpec[] = gpus
      .filter((g) => g.model.trim())
      .map((g) => ({
        model: g.model.trim(),
        count: Number(g.count) || 1,
        ...(g.vramGb.trim() ? { vramGb: Number(g.vramGb) } : {}),
      }));
    const fields = {
      name: name.trim(),
      hostname: textOrNull(hostname),
      environment: environment.trim() || 'Production',
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      os: textOrNull(os),
      cpuModel: textOrNull(cpuModel),
      cpuCores: numOrNull(cpuCores),
      ramGb: numOrNull(ramGb),
      ramType: textOrNull(ramType),
      storageGb: numOrNull(storageGb),
      storageType: storageType || null,
      gpus: gpuList,
      networkSpeed: textOrNull(networkSpeed),
      location: textOrNull(location),
      provider: textOrNull(provider),
      metadata: metadata.filter((m) => m.key.trim()).map((m) => ({ key: m.key.trim(), value: m.value })),
    };

    const parsed = (editing ? UpdateServerSchema : CreateServerSchema).safeParse(fields);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(`${issue.path.join('.') || 'Form'}: ${issue.message}`);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (server) await onUpdate(server.id, parsed.data as UpdateServerInput);
      else await onCreate(parsed.data as CreateServerInput);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the server');
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      title={editing ? `Edit ${server?.name}` : 'Add server'}
      description={editing ? 'Change the hardware, location or labels of this machine.' : 'A physical or rented machine. VMs and Kubernetes clusters are added on its page.'}
      size="lg"
      onClose={onClose}
      onSubmit={(e) => void submit(e)}
      footer={
        <>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Add server'}
          </button>
        </>
      }
    >
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <fieldset className="form-section">
        <legend>Basics</legend>
        <div className="field-grid">
          <Field label="Name *">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="prod-eu-node-01" required />
          </Field>
          <Field label="Hostname or IP">
            <input className="input mono" value={hostname} onChange={(e) => setHostname(e.target.value)} placeholder="10.0.1.24" />
          </Field>
          <Field label="Environment">
            <input className="input" list="sv-env-presets" value={environment} onChange={(e) => setEnvironment(e.target.value)} />
            <datalist id="sv-env-presets">
              {ENVIRONMENT_PRESETS.map((env) => (
                <option key={env} value={env} />
              ))}
            </datalist>
          </Field>
          <Field label="Operating system">
            <input className="input" value={os} onChange={(e) => setOs(e.target.value)} placeholder="Proxmox VE 8" />
          </Field>
          <Field label="Tags" hint="Comma separated" span={2}>
            <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="bare-metal, gpu, eu-central" />
          </Field>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Hardware</legend>
        <div className="field-grid cols-3">
          <Field label="CPU model" span={2}>
            <input className="input" value={cpuModel} onChange={(e) => setCpuModel(e.target.value)} placeholder="AMD EPYC 9354P" />
          </Field>
          <Field label="Cores">
            <input className="input" type="number" min={1} value={cpuCores} onChange={(e) => setCpuCores(e.target.value)} placeholder="32" />
          </Field>
          <Field label="Memory (GB)">
            <input className="input" type="number" min={1} value={ramGb} onChange={(e) => setRamGb(e.target.value)} placeholder="128" />
          </Field>
          <Field label="Memory type">
            <input className="input" value={ramType} onChange={(e) => setRamType(e.target.value)} placeholder="DDR5 ECC" />
          </Field>
          <Field label="Network">
            <input className="input" value={networkSpeed} onChange={(e) => setNetworkSpeed(e.target.value)} placeholder="10 Gbps" />
          </Field>
          <Field label="Storage (GB)">
            <input className="input" type="number" min={1} value={storageGb} onChange={(e) => setStorageGb(e.target.value)} placeholder="2000" />
          </Field>
          <Field label="Storage type">
            <select className="input" value={storageType} onChange={(e) => setStorageType(e.target.value as StorageType | '')}>
              <option value="">Not set</option>
              {STORAGE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="form-rows">
          <div className="form-rows-head">
            <span>GPUs</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setGpus((g) => [...g, { model: '', vramGb: '', count: '1' }])}>
              <Plus size={14} aria-hidden="true" />
              Add GPU
            </button>
          </div>
          {gpus.map((g, i) => (
            <div className="form-row gpu" key={i}>
              <input className="input" aria-label="GPU model" placeholder="NVIDIA L40S" value={g.model} onChange={(e) => setGpus((list) => list.map((x, j) => (j === i ? { ...x, model: e.target.value } : x)))} />
              <input className="input" aria-label="VRAM GB" type="number" min={0} placeholder="VRAM GB" value={g.vramGb} onChange={(e) => setGpus((list) => list.map((x, j) => (j === i ? { ...x, vramGb: e.target.value } : x)))} />
              <input className="input" aria-label="Count" type="number" min={1} placeholder="Count" value={g.count} onChange={(e) => setGpus((list) => list.map((x, j) => (j === i ? { ...x, count: e.target.value } : x)))} />
              <button type="button" className="icon-btn danger" aria-label="Remove GPU" onClick={() => setGpus((list) => list.filter((_, j) => j !== i))}>
                <Trash size={14} />
              </button>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Location</legend>
        <div className="field-grid">
          <Field label="Location">
            <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Tashkent DC-2, rack A12" />
          </Field>
          <Field label="Provider">
            <input className="input" value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="Hetzner / self-hosted" />
          </Field>
        </div>

        <div className="form-rows">
          <div className="form-rows-head">
            <span>Notes &amp; labels</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMetadata((m) => [...m, { key: '', value: '' }])}>
              <Plus size={14} aria-hidden="true" />
              Add field
            </button>
          </div>
          {metadata.map((m, i) => (
            <div className="form-row kv" key={i}>
              <input className="input" aria-label="Key" placeholder="ipmi" value={m.key} onChange={(e) => setMetadata((list) => list.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))} />
              <input className="input" aria-label="Value" placeholder="10.0.0.5" value={m.value} onChange={(e) => setMetadata((list) => list.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
              <button type="button" className="icon-btn danger" aria-label="Remove field" onClick={() => setMetadata((list) => list.filter((_, j) => j !== i))}>
                <Trash size={14} />
              </button>
            </div>
          ))}
        </div>
      </fieldset>
    </Dialog>
  );
}
