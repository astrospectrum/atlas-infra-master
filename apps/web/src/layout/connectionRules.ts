export interface ConnectionValidation {
  severity: 'ok' | 'warning' | 'error';
  title: string;
  message: string;
}

function norm(s?: string): string {
  return (s ?? '').toLowerCase();
}

function isClient(kind: string, label: string): boolean {
  return /client|browser|mobile|user|web/.test(kind) || /client|browser|user/.test(label);
}

function isEdge(kind: string, label: string): boolean {
  return /cdn|waf|edge|dns|lb|ingress|gateway/.test(kind) || /cdn|waf|edge|dns|balancer|ingress|gateway/.test(label);
}

function isData(kind: string, label: string): boolean {
  return /db|database|postgres|mysql|mongo|redis|cache|storage|s3|queue|kafka/.test(kind) ||
    /postgres|mysql|redis|cache|database|db|storage|s3|kafka/.test(label);
}

export function validateConnection(
  sourceId: string,
  targetId: string,
  sourceKind = '',
  targetKind = '',
  sourceLabel = '',
  targetLabel = '',
): ConnectionValidation {
  if (sourceId === targetId) {
    return {
      severity: 'error',
      title: 'Self-Referential Connection',
      message: 'A node cannot connect directly to itself.',
    };
  }

  const sk = norm(sourceKind);
  const tk = norm(targetKind);
  const sl = norm(sourceLabel);
  const tl = norm(targetLabel);

  if (isClient(sk, sl) && isData(tk, tl)) {
    return {
      severity: 'error',
      title: 'Direct Client-to-Database Connection',
      message:
        'Connecting clients directly to a database or cache exposes credentials and bypasses auth. Route traffic through an API or compute tier.',
    };
  }

  if (isData(sk, sl) && (isClient(tk, tl) || isEdge(tk, tl))) {
    return {
      severity: 'error',
      title: 'Invalid Upstream Data Flow',
      message:
        'Data stores should not initiate outbound connections to client or edge tiers.',
    };
  }

  if (isEdge(sk, sl) && isData(tk, tl)) {
    return {
      severity: 'warning',
      title: 'Edge-to-Data Bypass',
      message:
        'Connecting an edge/gateway node directly to a data store bypasses application logic and connection pooling.',
    };
  }

  return { severity: 'ok', title: '', message: '' };
}
