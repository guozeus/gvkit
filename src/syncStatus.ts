import { WorldPanel } from './world';
import { Notice, setIcon, type App, type EventRef, type Plugin } from 'obsidian';

import { readOverview, stale, STATUS_PATH } from './directorStatus';

interface NativeEvents {
 on?(name: string, callback: () => void): EventRef;
 offref?(ref: EventRef): void;
}
export interface NativeSync extends NativeEvents {
 getStatus?(): unknown;
 syncStatus?: string;
 ready?: boolean;
 gettingServer?: unknown;
 server?: { isConnected?(): boolean; isConnecting?(): boolean } | null;
 showSyncLog?(): void;
}
interface NativePlugins extends NativeEvents {
 getEnabledPluginById?(id: string): NativeSync | null;
}
type SyncApp = App & {
 internalPlugins?: NativePlugins;
 setting?: { open(): void; openTabById(id: string): void };
};
const states = {
 uninitialized: { text: '初始化中', icon: 'refresh-cw' },
 disconnected: { text: '未连接', icon: 'cloud-off' },
 error: { text: '同步出错', icon: 'alert-circle' },
 paused: { text: '已暂停', icon: 'pause' },
 syncing: { text: '同步中', icon: 'refresh-cw' },
 connecting: { text: '连接中', icon: 'refresh-cw' },
 synced: { text: '已同步', icon: 'check' },
 disabled: { text: '同步未启用', icon: 'cloud-off' },
 unknown: { text: '同步状态未知', icon: 'circle-help' },
} as const;
type SyncState = keyof typeof states;

/** The host getStatus can say synced while its server is still connecting.
 * Only the current ready connection can support the completed presentation. */
export function syncState(sync: NativeSync | null | undefined, online = true): SyncState {
 if (sync === null) return 'disabled';
 if (!sync || typeof sync.getStatus !== 'function') return 'unknown';
 try {
  const state = sync.getStatus();
  if (state === 'uninitialized' || state === 'disconnected' || state === 'error' || state === 'paused') return state;
  if (!online) return 'disconnected';
  if (sync.syncStatus === 'Connecting to server' || sync.gettingServer || sync.server?.isConnecting?.()) return 'connecting';
  if (state === 'syncing') return 'syncing';
  if (state !== 'synced' || typeof sync.server?.isConnected !== 'function') return 'unknown';
  if (!sync.server.isConnected()) return 'disconnected';
  return sync.ready === true ? 'synced' : 'connecting';
 } catch { return 'unknown'; }
}

function visibleEntry(button: HTMLElement) {
 if (!button.getClientRects().length) return false;
 const style = button.ownerDocument.defaultView?.getComputedStyle(button);
 return style?.visibility !== 'hidden' && style?.pointerEvents !== 'none'
  && button.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false;
}

// Selection belongs to the visible view, not to the movable header button.
export function syncDirectorSelection(view: { containerEl: HTMLElement }) {
 const button = view.containerEl?.querySelector<HTMLElement>('.gvkit-director-entry');
 const open = 'isDirectorOpen' in view && view.isDirectorOpen === true;
 button?.setAttribute('aria-pressed', String(open));
 const fallback = view.containerEl?.querySelector<HTMLElement>('.gvkit-director-fallback');
 if (fallback) fallback.hidden = !open || (!!button && visibleEntry(button));
}

// Native chrome hides .view-actions and draws only registered host icons.
// Keep the live status text, selection and badge together beside that reserved space.
function nativeControls(header: HTMLElement, actions: HTMLElement, changed: () => void) {
 const doc = header.ownerDocument;
 const bar = doc.createElement('div');
 bar.className = 'gvkit-native-actions';
 actions.before(bar);
 const left = header.querySelector<HTMLElement>('.view-header-left');
 const fit = () => {
  const css = doc.defaultView!.getComputedStyle(header);
  const padding = (parseFloat(css.paddingLeft) || 0) + (parseFloat(css.paddingRight) || 0);
  const right = Math.max(actions.offsetWidth, parseFloat(css.getPropertyValue('--native-header-actions-width')) || 0);
  // Leave room for the title and the gaps between the four header groups.
  const needed = padding + (left?.offsetWidth ?? 0) + right + bar.offsetWidth + 48 + 3 * (parseFloat(css.columnGap) || 0);
  if (header.clientWidth && needed > header.clientWidth) {
   if (header.nextElementSibling !== bar) header.after(bar);
  } else if (actions.previousElementSibling !== bar) actions.before(bar);
  changed();
 };
 const observer = new doc.defaultView!.ResizeObserver(fit);
 for (const el of [header, left, actions, bar]) if (el) observer.observe(el);
 return { actions, bar, fit, remove() { observer.disconnect(); bar.remove(); } };
}

/** One set of controls follows the active document on every device. */
export function registerSyncStatus(plugin: Plugin, toggleDirector?: () => Promise<void>): void {
 const app = plugin.app as SyncApp;
 const manager = app.internalPlugins;
 let sync: NativeSync | null | undefined;
 let statusRef: EventRef | null = null;
 let button: HTMLButtonElement | null = null;
 let icon: HTMLElement | null = null;
 let label: HTMLElement | null = null;
 let disposed = false;
 let director: HTMLButtonElement | null = null;
 let world: WorldPanel | undefined;
 let paper: HTMLButtonElement | undefined;
 let native: ReturnType<typeof nativeControls> | undefined;
 let previous: { containerEl: HTMLElement } | undefined;
 let revision = 0;
 const badge = async () => {
  if (!director || !app.vault) return;
  const token = ++revision;
  let count = 0;
  try {
   const data = await readOverview(app);
   if (data && !stale(data)) count = Object.values(data.states).filter(s => s === 'owner').length;
  } catch (error) { console.warn('读取主任角标出错', error); }
  if (disposed || token !== revision) return;
  director.classList.toggle('needs-owner', count > 0);
  director.title = count ? '办公室主任 · ' + count + ' 项需要我处理' : '办公室主任';
  director.setAttribute('aria-label', director.title);
 };
 const detach = () => {
  if (statusRef) sync?.offref?.(statusRef);
  statusRef = null;
 };
 const current = (): NativeSync | null | undefined => {
  try { return manager?.getEnabledPluginById?.('sync'); }
  catch { return undefined; }
 };
 const open = () => {
  try {
   const active = current();
   if (typeof active?.showSyncLog === 'function') active.showSyncLog();
   else { app.setting?.open(); app.setting?.openTabById(active ? 'sync' : 'core-plugins'); }
  } catch { new Notice('无法打开同步状态，请在 Obsidian 设置中查看同步'); }
 };
 const refresh = () => {
  if (disposed) return;
  const next = current();
  if (next !== sync) {
   detach(); sync = next;
   if (typeof sync?.on === 'function' && typeof sync.offref === 'function') statusRef = sync.on('status-change', refresh);
  }
  const view = app.workspace.getMostRecentLeaf()?.view;
  const header = view?.containerEl.querySelector<HTMLElement>('.view-header');
  const actions = header?.querySelector<HTMLElement>('.view-actions');
  const useNative = header?.ownerDocument.body.matches('.is-phone.has-native-chrome');
  if (native && (!useNative || native.actions !== actions)) { native.remove(); native = undefined; }
  if (view && header && actions && useNative && !native) {
   native = nativeControls(header, actions, () => { world?.position(); syncDirectorSelection(view); });
  }
  const parent = native?.bar ?? actions ?? header;
  if (paper && paper.parentElement !== parent) { world?.close(); paper.remove(); }
  if (previous && previous !== view) { director?.remove(); syncDirectorSelection(previous); }
  previous = view;
  if (!parent) { button?.remove(); director?.remove(); if (view) syncDirectorSelection(view); return; }
  const doc = parent.ownerDocument;
  if (!button) {
   button = doc.createElement('button');
   button.type = 'button'; button.className = 'gvkit-sync-status clickable-icon';
   icon = button.appendChild(doc.createElement('span')); icon.setAttribute('aria-hidden', 'true');
   label = button.appendChild(doc.createElement('span')); label.setAttribute('role', 'status'); label.setAttribute('aria-live', 'polite');
   button.onclick = open;
  }
  if (button.parentElement !== parent) parent.prepend(button);
  if (toggleDirector) {
   if (!director) {
    const entry = director = doc.createElement('button');
    entry.type = 'button';
    entry.className = 'gvkit-director-entry clickable-icon';
    entry.title = '办公室主任';
    entry.setAttribute('aria-label', entry.title);
    setIcon(entry, 'bot');
    void badge();
    entry.onclick = async () => {
     if (entry.disabled) return;
     entry.disabled = true;
     try { world?.close(); await toggleDirector(); }
     catch (error) { console.error('切换办公室主任出错', error); new Notice('切换办公室主任出错，请重试'); }
     finally { entry.disabled = false; refresh(); }
    };
   }
   if (button.nextElementSibling !== director) button.after(director);
  }
  if (app.vault) {
   if (!paper) {
    paper = doc.createElement('button');
    paper.type = 'button';
    paper.className = 'gvkit-world-entry clickable-icon';
    paper.title = '看世界';
    paper.setAttribute('aria-label', paper.title);
    setIcon(paper, 'newspaper');
    world = new WorldPanel(app, paper);
   }
   const after = director ?? button;
   if (after.nextElementSibling !== paper) after.after(paper);
  }
  const state = syncState(sync, doc.defaultView?.navigator.onLine !== false);
  const presentation = states[state];
  if (button.dataset.state !== state) {
   button.dataset.state = state;
   setIcon(icon!, presentation.icon); label!.textContent = presentation.text;
   button.title = `Obsidian Sync · ${presentation.text}`;
   button.setAttribute('aria-label', `${button.title}，查看同步日志或设置`);
  }
  if (native) native.fit();
  else if (view && director) syncDirectorSelection(view);
 };
 const listen = (doc: Document) => {
  plugin.registerDomEvent(doc, 'visibilitychange', refresh);
  const win = doc.defaultView;
  if (win) {
   plugin.registerDomEvent(win, 'focus', refresh);
   plugin.registerDomEvent(win, 'online', refresh);
   plugin.registerDomEvent(win, 'offline', refresh);
  }
 };
 if (typeof manager?.on === 'function' && typeof manager.offref === 'function') {
  const ref = manager.on('change', refresh);
  plugin.register(() => manager.offref!(ref));
 }
 plugin.registerEvent(app.workspace.on('active-leaf-change', refresh));
 plugin.registerEvent(app.workspace.on('layout-change', refresh));
 plugin.registerEvent(app.workspace.on('window-open', (_win, win) => listen(win.document)));
 if (toggleDirector && app.vault) {
  for (const event of ['create', 'modify', 'delete', 'rename']) {
   plugin.registerEvent(app.vault.on(event as 'modify', file => { if (file.path === STATUS_PATH) void badge(); }));
  }
  plugin.registerDomEvent(window, 'focus', () => { void badge(); });
 }
 const doc = app.workspace.containerEl.ownerDocument;
 listen(doc);
 let nativePhone = doc.body.matches('.is-phone.has-native-chrome');
 const chrome = new doc.defaultView!.MutationObserver(() => {
  const next = doc.body.matches('.is-phone.has-native-chrome');
  if (nativePhone !== next) { nativePhone = next; refresh(); }
 });
 chrome.observe(doc.body, { attributes: true, attributeFilter: ['class'] });
 plugin.register(() => {
  disposed = true; chrome.disconnect(); native?.remove();
  world?.close(); paper?.remove(); detach(); button?.remove(); director?.remove();
  if (previous) syncDirectorSelection(previous);
 });
 app.workspace.onLayoutReady(refresh);
}
