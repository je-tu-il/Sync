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
    this.serverUrl = url.trim().replace(/\/$/, '');
    await storage.setItem(SERVER_HOST_KEY, this.serverUrl);
    await this.checkProximity();
  }

  // Vérifier la proximité du PC Windows (Mode Hors-Ligne Direct AirDrop P2P)
  async checkProximity(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000); // 2 secondes max pour réactivité

      const res = await fetch(`${this.serverUrl}/api/status`, {
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        this.isNearby = true;
        this.hostStatus = {
          online: true,
          deviceName: data.deviceName || 'Windows-PC',
          ip: data.ip,
          port: data.port,
          protocol: data.protocol || 'AirSync-P2P',
          integrityCheck: data.integrityCheck || 'SHA-256'
        };
        this.notify();
        return true;
      }
    } catch {
      // Échec de connexion de proximité
    }

    this.isNearby = false;
    this.hostStatus = null;
    this.notify();
    return false;
  }

  // Récupérer l'arborescence du coffre Obsidian
  async fetchVaultTree(): Promise<VaultTreeItem[]> {
    if (!this.isNearby) {
      const cached = await storage.getObject<VaultTreeItem[]>('@cached_vault_tree', []);
      return cached;
    }

    try {
      const res = await fetch(`${this.serverUrl}/api/vault/tree`);
      if (res.ok) {
        const data = await res.json();
        await storage.setObject('@cached_vault_tree', data.tree || []);
        return data.tree || [];
      }
    } catch (err) {
      console.warn('Fetch vault error:', err);
    }
    return await storage.getObject<VaultTreeItem[]>('@cached_vault_tree', []);
  }

  // Récupérer le contenu d'une note avec validation d'intégrité SHA-256
  async fetchNoteContent(relPath: string): Promise<{ content: string; verification: IntegrityVerificationResult }> {
    const res = await fetch(`${this.serverUrl}/api/vault/file?path=${encodeURIComponent(relPath)}`);
    if (!res.ok) {
      throw new Error(`Erreur lors du téléchargement de la note (${res.status})`);
    }

    const content = await res.text();
    const serverSha = res.headers.get('X-File-SHA256') || '';

    // Calcul du SHA-256 local
    const localSha = await integrityChecker.calculateTextSha256(content);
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
    if (!this.isNearby) {
      return await storage.getObject<AudioTrack[]>(`@cached_tracks_${type}`, []);
    }

    try {
      const res = await fetch(`${this.serverUrl}/api/media/list?type=${type}`);
      if (res.ok) {
        const data = await res.json();
        const tracks: AudioTrack[] = data.tracks || [];
        await storage.setObject(`@cached_tracks_${type}`, tracks);
        return tracks;
      }
    } catch (err) {
      console.warn(`Fetch media error (${type}):`, err);
    }
    return await storage.getObject<AudioTrack[]>(`@cached_tracks_${type}`, []);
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
