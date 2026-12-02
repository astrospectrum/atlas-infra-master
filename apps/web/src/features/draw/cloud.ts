import type { DrawingDto, DrawingSummaryDto } from '@atlas/shared';
import type { DrawElement } from './types';

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Request failed (${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Drawings saved to the signed-in user's account (`/api/drawings`). */
export const drawingsApi = {
  list: () => apiFetch<DrawingSummaryDto[]>('/api/drawings'),
  get: (id: string) => apiFetch<DrawingDto>(`/api/drawings/${id}`),
  create: (title: string, elements: DrawElement[]) =>
    apiFetch<DrawingDto>('/api/drawings', { method: 'POST', body: JSON.stringify({ title, elements }) }),
  update: (id: string, patch: { title?: string; elements?: DrawElement[] }) =>
    apiFetch<DrawingDto>(`/api/drawings/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  remove: (id: string) => apiFetch<void>(`/api/drawings/${id}`, { method: 'DELETE' }),
};
