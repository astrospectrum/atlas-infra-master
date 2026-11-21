import type { Architecture } from './types';

/** Returns a list of problems; empty means the architecture is consistent. */
export function validateArchitecture(arch: Architecture): string[] {
  const errors: string[] = [];
  const layers = new Set(arch.layers);
  const groupIds = new Set(arch.groups.map((g) => g.id));
  const nodeIds = new Set(arch.nodes.map((n) => n.id));

  for (const g of arch.groups) {
    if (!layers.has(g.layer)) errors.push(`group ${g.id}: layer ${g.layer} not declared`);
    if (g.parent && !groupIds.has(g.parent)) errors.push(`group ${g.id}: parent ${g.parent} missing`);
    if (g.parent === g.id) errors.push(`group ${g.id}: is its own parent`);
  }
  for (const n of arch.nodes) {
    if (!layers.has(n.layer)) errors.push(`node ${n.id}: layer ${n.layer} not declared`);
    if (n.group && !groupIds.has(n.group)) errors.push(`node ${n.id}: group ${n.group} missing`);
    if (groupIds.has(n.id)) errors.push(`node ${n.id}: id collides with a group`);
    if (!n.why) errors.push(`node ${n.id}: missing why`);
  }
  for (const e of arch.edges) {
    if (!layers.has(e.layer)) errors.push(`edge ${e.from}->${e.to}: layer ${e.layer} not declared`);
    if (!nodeIds.has(e.from)) errors.push(`edge ${e.from}->${e.to}: source missing`);
    if (!nodeIds.has(e.to)) errors.push(`edge ${e.from}->${e.to}: target missing`);
  }
  const edgeKeys = new Set(arch.edges.map((e) => `${e.from}->${e.to}`));
  for (const t of arch.traces ?? []) {
    if (t.steps.length === 0) errors.push(`trace ${t.id}: has no steps`);
    for (const st of t.steps) {
      if (!edgeKeys.has(`${st.from}->${st.to}`)) errors.push(`trace ${t.id}: no edge ${st.from}->${st.to}`);
    }
  }
  return errors;
}
