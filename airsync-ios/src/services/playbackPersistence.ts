import { storage } from './storage';
import { TrackProgress } from '../types';

const PROGRESS_KEY_PREFIX = '@syncvault_track_progress_';
const ALL_TRACKS_KEY = '@syncvault_all_tracked_ids';

class PlaybackPersistence {
  // Sauvegarder la position exacte d'une piste
  async saveProgress(
    trackId: string,
    filename: string,
    positionMillis: number,
    durationMillis: number
  ): Promise<void> {
    if (!trackId || durationMillis <= 0) return;

    const percentage = Math.min(100, Math.round((positionMillis / durationMillis) * 100));
    const completed = percentage >= 95;

    const progress: TrackProgress = {
      trackId,
      filename,
      positionMillis,
      durationMillis,
      percentage,
      lastPlayed: Date.now(),
      completed
    };

    await storage.setObject(`${PROGRESS_KEY_PREFIX}${trackId}`, progress);

    // Mettre à jour l'index des IDs suivis
    const allIds = await storage.getObject<string[]>(ALL_TRACKS_KEY, []);
    if (!allIds.includes(trackId)) {
      allIds.push(trackId);
      await storage.setObject(ALL_TRACKS_KEY, allIds);
    }
  }

  // Récupérer la progression d'une piste spécifique
  async getProgress(trackId: string): Promise<TrackProgress | null> {
    if (!trackId) return null;
    return await storage.getObject<TrackProgress | null>(`${PROGRESS_KEY_PREFIX}${trackId}`, null);
  }

  // Obtenir la map de progression de toutes les pistes
  async getAllProgressMap(): Promise<Record<string, TrackProgress>> {
    const allIds = await storage.getObject<string[]>(ALL_TRACKS_KEY, []);
    const map: Record<string, TrackProgress> = {};

    await Promise.all(
      allIds.map(async id => {
        const item = await this.getProgress(id);
        if (item) {
          map[id] = item;
        }
      })
    );

    return map;
  }

  // Réinitialiser la progression d'une piste
  async resetProgress(trackId: string): Promise<void> {
    await storage.removeItem(`${PROGRESS_KEY_PREFIX}${trackId}`);
  }
}

export const playbackPersistence = new PlaybackPersistence();
