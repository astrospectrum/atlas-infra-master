/** The docked YAML panel remembers whether it was open and how wide it was, per browser. */

const KEY = 'atlas.yamlPanel.v1';

export const EDITOR_MIN_WIDTH = 300;
export const EDITOR_DEFAULT_WIDTH = 440;

export interface YamlPanelPrefs {
  open: boolean;
  width: number;
}

/** Never wider than about half the window, so the canvas always keeps room. */
export function clampEditorWidth(width: number): number {
  const max = typeof window === 'undefined' ? 900 : Math.max(EDITOR_MIN_WIDTH, Math.round(window.innerWidth * 0.55));
  return Math.round(Math.min(Math.max(width, EDITOR_MIN_WIDTH), max));
}

export function readYamlPanelPrefs(): YamlPanelPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<YamlPanelPrefs> | null;
    return {
      open: raw?.open === true,
      width: clampEditorWidth(typeof raw?.width === 'number' ? raw.width : EDITOR_DEFAULT_WIDTH),
    };
  } catch {
    return { open: false, width: EDITOR_DEFAULT_WIDTH };
  }
}

export function writeYamlPanelPrefs(prefs: YamlPanelPrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Private mode or blocked storage: the panel still works, it just forgets.
  }
}
