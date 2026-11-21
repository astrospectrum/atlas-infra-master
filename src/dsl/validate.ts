import type { Architecture } from './types';

export type IssuePath = (string | number)[];

export interface Issue {
  severity: 'error' | 'warning';
  message: string;
  /** Path into the architecture document, e.g. ['nodes', 3, 'group']. */
  path: IssuePath;
}

/**
 * Semantic checks that a schema cannot express: references between items,
 * duplicate ids, parent cycles, undeclared layers, traces that follow edges.
 * Errors make the architecture unrenderable; warnings are advice.
 */
export function validateArchitecture(arch: Architecture): Issue[] {
  const issues: Issue[] = [];
  const error = (message: string, path: IssuePath) => issues.push({ severity: 'error', message, path });
  const warn = (message: string, path: IssuePath) => issues.push({ severity: 'warning', message, path });

  const layers = new Set(arch.layers);
  const groupIds = new Set<string>();
  const nodeIds = new Set<string>();

  arch.groups.forEach((g, i) => {
    if (groupIds.has(g.id)) error(`Duplicate group id "${g.id}"`, ['groups', i, 'id']);
    groupIds.add(g.id);
  });
  arch.nodes.forEach((n, i) => {
    if (nodeIds.has(n.id)) error(`Duplicate node id "${n.id}"`, ['nodes', i, 'id']);
    if (groupIds.has(n.id)) error(`Node id "${n.id}" is already used by a group`, ['nodes', i, 'id']);
    nodeIds.add(n.id);
  });

  const parentOf = new Map(arch.groups.map((g) => [g.id, g.parent]));
  arch.groups.forEach((g, i) => {
    if (!layers.has(g.layer)) error(`Layer "${g.layer}" is not listed in layers`, ['groups', i, 'layer']);
    if (g.parent !== undefined) {
      if (!groupIds.has(g.parent)) error(`Parent group "${g.parent}" does not exist`, ['groups', i, 'parent']);
      // Walk up the chain; revisiting a group means a cycle.
      const seen = new Set([g.id]);
      let cur: string | undefined = g.parent;
      while (cur !== undefined && groupIds.has(cur)) {
        if (seen.has(cur)) {
          error(`Group "${g.id}" is inside itself (parent cycle)`, ['groups', i, 'parent']);
          break;
        }
        seen.add(cur);
        cur = parentOf.get(cur);
      }
    }
  });

  arch.nodes.forEach((n, i) => {
    if (!layers.has(n.layer)) error(`Layer "${n.layer}" is not listed in layers`, ['nodes', i, 'layer']);
    if (n.group !== undefined && !groupIds.has(n.group)) {
      error(`Group "${n.group}" does not exist`, ['nodes', i, 'group']);
    }
    if (!n.why) warn(`Node "${n.id}" has no "why": explain why it is here`, ['nodes', i]);
  });

  const refError = (id: string, path: IssuePath) =>
    groupIds.has(id)
      ? error(`"${id}" is a group; edges connect nodes`, path)
      : error(`Node "${id}" does not exist`, path);

  arch.edges.forEach((e, i) => {
    if (!layers.has(e.layer)) error(`Layer "${e.layer}" is not listed in layers`, ['edges', i, 'layer']);
    if (!nodeIds.has(e.from)) refError(e.from, ['edges', i, 'from']);
    if (!nodeIds.has(e.to)) refError(e.to, ['edges', i, 'to']);
  });

  const edgeKeys = new Set(arch.edges.map((e) => `${e.from}->${e.to}`));
  (arch.traces ?? []).forEach((t, ti) => {
    if (t.steps.length === 0) error(`Trace "${t.id}" has no steps`, ['traces', ti, 'steps']);
    t.steps.forEach((st, si) => {
      if (!edgeKeys.has(`${st.from}->${st.to}`)) {
        error(`No edge ${st.from} → ${st.to}; trace steps must follow edges`, ['traces', ti, 'steps', si]);
      }
    });
  });

  return issues;
}
