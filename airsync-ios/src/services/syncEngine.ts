import { SyncHostStatus, VaultTreeItem, AudioTrack, IntegrityVerificationResult } from '../types';
import { integrityChecker } from './integrityChecker';
import { storage } from './storage';

const SERVER_HOST_KEY = '@syncvault_server_host';
const DEFAULT_HOST = 'http://192.168.1.164:8765';

export interface SyncLogEntry {
  id: string;
  filename: string;
  folder: string;
  status: 'verified' | 'failed' | 'downloading';
  sha256: string;
  sizeBytes: number;
  timestamp: number;
}

type SyncStateListener = (state: {
  isNearby: boolean;
  isSyncing: boolean;
  hostStatus: SyncHostStatus | null;
  logs: SyncLogEntry[];
}) => void;

class SyncEngine {
  private serverUrl: string = DEFAULT_HOST;
  private proximityCheck = 0;
  private isNearby: boolean = false;
  private isSyncing: boolean = false;
  private hostStatus: SyncHostStatus | null = null;
  private logs: SyncLogEntry[] = [];
  private listeners: Set<SyncStateListener> = new Set();

  async init(): Promise<void> {
    const saved = await storage.getItem(SERVER_HOST_KEY);
    if (saved) {
      this.serverUrl = saved;
    }
    await this.checkProximity();
  }

  getServerUrl(): string {
    return this.serverUrl;
  }

  async setServerUrl(url: string): Promise<void> {
    const normalized = url.trim().replace(/\/+$/, '');
    if (!/^https?:\/\/(?:\[[0-9a-f:]+\]|[\w.-]+)(?::\d{1,5})?$/i.test(normalized)) {
      throw new Error('Saisissez une adresse HTTP ou HTTPS avec le port du PC, si nécessaire.');
    }
    this.serverUrl = normalized;
    this.hostStatus = null;
    this.isNearby = false;
    this.proximityCheck += 1;
    this.notify();
    await storage.setItem(SERVER_HOST_KEY, this.serverUrl);
    await this.checkProximity();
  }

  // Vérifier la proximité du PC Windows (Mode Hors-Ligne Direct AirDrop P2P)
  async checkProximity(): Promise<boolean> {
    const check = ++this.proximityCheck;
    try {
      const data = await this.request('/api/status', response => response.json(), 2000);
      if (check !== this.proximityCheck) return false;
      if (data && typeof data === 'object') {
        this.isNearby = true;
        this.hostStatus = {
          online: true,
          deviceName: data.deviceName || 'Windows-PC',
          ip: data.ip,
          port: data.port,
          protocol: data.protocol || 'HTTP local',
          integrityCheck: data.integrityCheck || 'SHA-256'
        };
        this.notify();
        return true;
      }
    } catch {
      // Échec de connexion de proximité
    }

    if (check === this.proximityCheck) {
      this.isNearby = false;
      this.hostStatus = null;
      this.notify();
    }
    return false;
  }

  // Récupérer l'arborescence du coffre Obsidian
  async fetchVaultTree(): Promise<VaultTreeItem[]> {
    return this.fetchList<VaultTreeItem>('/api/vault/tree', 'vault_tree', 'tree');
  }

  // Récupérer le contenu d'une note avec validation d'intégrité SHA-256
  async fetchNoteContent(relPath: string): Promise<{ content: string; verification: IntegrityVerificationResult }> {
    const host = this.serverUrl;
    const { content, serverSha } = await this.request(
      `/api/vault/file?path=${encodeURIComponent(relPath)}`,
      async response => ({
        content: await response.text(),
        serverSha: response.headers.get('X-File-SHA256') || ''
      })
    );

    // Calcul du SHA-256 local
    const localSha = await integrityChecker.calculateTextSha256(content);
    if (host !== this.serverUrl) throw new Error('Le serveur a changé pendant le chargement.');
    const verification = integrityChecker.verifyHashMatch(localSha, serverSha, relPath);

    // Journaliser
    this.addLog({
      id: Math.random().toString(36).substring(7),
      filename: relPath,
      folder: 'Notes',
      status: verification.verified ? 'verified' : 'failed',
      sha256: localSha,
      sizeBytes: content.length,
      timestamp: Date.now()
    });

    return { content, verification };
  }

  // Récupérer la liste des pistes audio (Podcasts / Musique)
  async fetchMediaList(type: 'podcasts' | 'music'): Promise<AudioTrack[]> {
    return this.fetchList<AudioTrack>(`/api/media/list?type=${type}`, `tracks_${type}`, 'tracks');
  }

  private async fetchList<T>(path: string, cacheName: string, field: string): Promise<T[]> {
    const host = this.serverUrl;
    const key = `@syncvault_cache:${host}:${cacheName}`;
    if (this.isNearby) {
      try {
        const data = await this.request(path, response => response.json());
        if (host !== this.serverUrl) return [];
        if (Array.isArray(data?.[field])) {
          await storage.setObject(key, data[field]);
          return host === this.serverUrl ? data[field] : [];
        }
      } catch {
        // Fall back to data previously loaded from this host.
      }
    }
    return host === this.serverUrl ? await storage.getObject<T[]>(key, []) : [];
  }

  private async request<T>(path: string, decode: (response: Response) => Promise<T>, timeout = 5000): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(`${this.serverUrl}${path}`, { signal: controller.signal });
      if (!response.ok) throw new Error(`Le serveur a répondu avec le code ${response.status}.`);
      return await decode(response);
    } finally {
      clearTimeout(timer);
    }
  }

  private addLog(entry: SyncLogEntry): void {
    this.logs.unshift(entry);
    if (this.logs.length > 50) this.logs.pop();
    this.notify();
  }

  addListener(listener: SyncStateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    const state = {
      isNearby: this.isNearby,
      isSyncing: this.isSyncing,
      hostStatus: this.hostStatus,
      logs: [...this.logs]
    };
    this.listeners.forEach(cb => cb(state));
  }
}

export const syncEngine = new SyncEngine();
