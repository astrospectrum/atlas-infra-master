import { useState, type FormEvent } from 'react';
import {
  CreateK8sClusterSchema,
  CreateVmSchema,
  type CreateK8sClusterInput,
  type CreateVmInput,
  type K8sClusterDto,
  type VirtualMachineDto,
} from '@atlas/shared';
import { Dialog, Field } from '../../ui/Dialog';
import { CLUSTER_STATUSES, NODE_ROLES, VM_STATUSES } from './inventory';

function SaveFooter({ onClose, submitting, label }: { onClose: () => void; submitting: boolean; label: string }) {
  return (
    <>
      <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
        Cancel
      </button>
      <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
        {submitting ? 'Saving…' : label}
      </button>
    </>
  );
}

interface VmDialogProps {
  serverName: string;
  vm?: VirtualMachineDto | null;
  /** Free capacity on the host, shown as a hint next to the fields. */
  free: { cpu: number | null; ram: number | null; disk: number | null };
  onClose: () => void;
  onSave: (input: CreateVmInput) => Promise<void>;
}

export function VmDialog({ serverName, vm, free, onClose, onSave }: VmDialogProps) {
  const [name, setName] = useState(vm?.name ?? '');
  const [vcpu, setVcpu] = useState(String(vm?.vcpu ?? 2));
  const [ramGb, setRamGb] = useState(String(vm?.ramGb ?? 4));
  const [storageGb, setStorageGb] = useState(String(vm?.storageGb ?? 40));
  const [os, setOs] = useState(vm?.os ?? 'Ubuntu 24.04');
  const [status, setStatus] = useState<CreateVmInput['status']>(vm?.status ?? 'running');
  const [ipAddress, setIpAddress] = useState(vm?.ipAddress ?? '');
  const [notes, setNotes] = useState(vm?.notes ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = CreateVmSchema.safeParse({
      name: name.trim(),
      vcpu: Number(vcpu),
      ramGb: Number(ramGb),
      storageGb: Number(storageGb),
      os: os.trim() || undefined,
      status,
      ipAddress: ipAddress.trim() || null,
      notes: notes.trim() || null,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(`${issue.path.join('.') || 'Form'}: ${issue.message}`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSave(parsed.data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the VM');
      setSubmitting(false);
    }
  };

  const hint = (v: number | null, unit: string) =>
    v === null ? undefined : v < 0 ? `Host already ${-v} ${unit} over` : `${v} ${unit} free on the host`;

  return (
    <Dialog
      title={vm ? `Edit ${vm.name}` : 'Add virtual machine'}
      description={`Runs on ${serverName}.`}
      onClose={onClose}
      onSubmit={(e) => void submit(e)}
      footer={<SaveFooter onClose={onClose} submitting={submitting} label={vm ? 'Save changes' : 'Add VM'} />}
    >
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      <div className="field-grid cols-3">
        <Field label="Name *" span={2}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="app-01" required />
        </Field>
        <Field label="Status">
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as CreateVmInput['status'])}>
            {VM_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="vCPU" hint={hint(free.cpu, 'cores')}>
          <input className="input" type="number" min={1} value={vcpu} onChange={(e) => setVcpu(e.target.value)} />
        </Field>
        <Field label="Memory (GB)" hint={hint(free.ram, 'GB')}>
          <input className="input" type="number" min={1} value={ramGb} onChange={(e) => setRamGb(e.target.value)} />
        </Field>
        <Field label="Disk (GB)" hint={hint(free.disk, 'GB')}>
          <input className="input" type="number" min={1} value={storageGb} onChange={(e) => setStorageGb(e.target.value)} />
        </Field>
        <Field label="Operating system" span={2}>
          <input className="input" value={os} onChange={(e) => setOs(e.target.value)} />
        </Field>
        <Field label="IP address">
          <input className="input mono" value={ipAddress} onChange={(e) => setIpAddress(e.target.value)} placeholder="10.10.0.12" />
        </Field>
        <Field label="Notes" span={3}>
          <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What runs here, who owns it" />
        </Field>
      </div>
    </Dialog>
  );
}

interface ClusterDialogProps {
  serverName: string;
  cluster?: K8sClusterDto | null;
  vms: VirtualMachineDto[];
  onClose: () => void;
  onSave: (input: CreateK8sClusterInput) => Promise<void>;
}

export function ClusterDialog({ serverName, cluster, vms, onClose, onSave }: ClusterDialogProps) {
  const [name, setName] = useState(cluster?.name ?? '');
  const [version, setVersion] = useState(cluster?.version ?? '1.31');
  const [nodeRole, setNodeRole] = useState<CreateK8sClusterInput['nodeRole']>(cluster?.nodeRole ?? 'worker');
  const [status, setStatus] = useState<CreateK8sClusterInput['status']>(cluster?.status ?? 'active');
  const [vmId, setVmId] = useState(cluster?.vmId ?? '');
  const [podCidr, setPodCidr] = useState(cluster?.podCidr ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = CreateK8sClusterSchema.safeParse({
      name: name.trim(),
      version: version.trim() || undefined,
      nodeRole,
      status,
      vmId: vmId || null,
      podCidr: podCidr.trim() || null,
      metadata: cluster?.metadata ?? [],
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(`${issue.path.join('.') || 'Form'}: ${issue.message}`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSave(parsed.data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the cluster');
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      title={cluster ? `Edit ${cluster.name}` : 'Add Kubernetes cluster'}
      description={`A cluster with a node on ${serverName}.`}
      onClose={onClose}
      onSubmit={(e) => void submit(e)}
      footer={<SaveFooter onClose={onClose} submitting={submitting} label={cluster ? 'Save changes' : 'Add cluster'} />}
    >
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      <div className="field-grid">
        <Field label="Name *">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="prod-k3s" required />
        </Field>
        <Field label="Version">
          <input className="input mono" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.31" />
        </Field>
        <Field label="Node role">
          <select className="input" value={nodeRole} onChange={(e) => setNodeRole(e.target.value as CreateK8sClusterInput['nodeRole'])}>
            {NODE_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as CreateK8sClusterInput['status'])}>
            {CLUSTER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Runs on" hint={vms.length ? undefined : 'Add a VM first to pin the node to it'}>
          <select className="input" value={vmId} onChange={(e) => setVmId(e.target.value)}>
            <option value="">The host itself (bare metal)</option>
            {vms.map((v) => (
              <option key={v.id} value={v.id}>
                VM · {v.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Pod CIDR">
          <input className="input mono" value={podCidr} onChange={(e) => setPodCidr(e.target.value)} placeholder="10.42.0.0/16" />
        </Field>
      </div>
    </Dialog>
  );
}
