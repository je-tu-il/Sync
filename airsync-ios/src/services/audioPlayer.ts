import { Audio, AVPlaybackStatus } from 'expo-av';
import { AudioTrack, PlayerProfile } from '../types';
import { playbackPersistence } from './playbackPersistence';

export const DEFAULT_PROFILES: PlayerProfile[] = [
  {
    id: 'music-profile',
    name: 'Musique',
    icon: 'music',
    folderType: 'music',
    speed: 1.0,
    shuffle: true,
    description: 'Lecture aléatoire complète à vitesse normale (x1.0)'
  },
  {
    id: 'podcast-profile',
    name: 'Podcasts & Éducation',
    icon: 'headphones',
    folderType: 'podcasts',
    speed: 1.75,
    shuffle: false,
    description: 'Lecture séquentielle accélérée (x1.75) avec reprise exacte'
  }
];

type PlaybackListener = (status: {
  isPlaying: boolean;
  positionMillis: number;
  durationMillis: number;
  currentTrack: AudioTrack | null;
  speed: number;
}) => void;

class AudioPlayerService {
  private sound: Audio.Sound | null = null;
  private currentTrack: AudioTrack | null = null;
  private currentProfile: PlayerProfile = DEFAULT_PROFILES[1]; // Défaut Podcasts
  private playlist: AudioTrack[] = [];
  private shuffledIndices: number[] = [];
  private currentIndex: number = -1;
  private isPlaying: boolean = false;
  private listeners: Set<PlaybackListener> = new Set();
  private lastSavedSec: number = 0;

  async initAudio(): Promise<void> {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        staysActiveInBackground: true,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false
      });
    } catch (err) {
      console.warn('Audio mode config error:', err);
    }
  }

  setProfile(profile: PlayerProfile): void {
    this.currentProfile = profile;
    if (this.sound) {
      this.sound.setRateAsync(profile.speed, true).catch(() => {});
    }
  }

  getProfile(): PlayerProfile {
    return this.currentProfile;
  }

  setPlaylist(tracks: AudioTrack[]): void {
    this.playlist = [...tracks];
    this.generateQueue();
  }

  private generateQueue(): void {
    this.shuffledIndices = this.playlist.map((_, i) => i);
    if (this.currentProfile.shuffle) {
      // Mélange de Fisher-Yates
      for (let i = this.shuffledIndices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.shuffledIndices[i], this.shuffledIndices[j]] = [this.shuffledIndices[j], this.shuffledIndices[i]];
      }
    }
  }

  async playTrack(track: AudioTrack, serverBaseUrl: string): Promise<void> {
    await this.initAudio();

    if (this.sound) {
      await this.sound.unloadAsync().catch(() => {});
      this.sound = null;
    }

    this.currentTrack = track;
    this.currentIndex = this.playlist.findIndex(t => t.id === track.id);

    // Vérifier s'il y a une progression sauvegardée pour cette piste !
    const savedProgress = await playbackPersistence.getProgress(track.id);
    let startPosition = 0;
    if (savedProgress && !savedProgress.completed && savedProgress.positionMillis > 0) {
      startPosition = savedProgress.positionMillis;
    }

    const streamUrl = `${serverBaseUrl}/api/media/stream?type=${track.type}&file=${encodeURIComponent(track.filename)}`;

    const { sound } = await Audio.Sound.createAsync(
      { uri: streamUrl },
      {
        shouldPlay: true,
        positionMillis: startPosition,
        rate: this.currentProfile.speed,
        shouldCorrectPitch: true
      },
      this.onPlaybackStatusUpdate
    );

    this.sound = sound;
    this.isPlaying = true;
    this.notify();
  }

  private onPlaybackStatusUpdate = (status: AVPlaybackStatus): void => {
    if (!status.isLoaded) {
      this.isPlaying = false;
      this.notify();
      return;
    }

    this.isPlaying = status.isPlaying;

    if (this.currentTrack && status.durationMillis && status.durationMillis > 0) {
      const curSec = Math.floor(status.positionMillis / 1000);
      // Sauvegarder la position toutes les 3 secondes pour ne pas saturer l'I/O
      if (Math.abs(curSec - this.lastSavedSec) >= 3) {
        this.lastSavedSec = curSec;
        playbackPersistence.saveProgress(
          this.currentTrack.id,
          this.currentTrack.filename,
          status.positionMillis,
          status.durationMillis
        );
      }
    }

    if (status.didJustFinish) {
      // Marquer comme terminée
      if (this.currentTrack && status.durationMillis) {
        playbackPersistence.saveProgress(
          this.currentTrack.id,
          this.currentTrack.filename,
          status.durationMillis,
          status.durationMillis
        );
      }
      this.playNext();
    }

    this.notify(status.positionMillis, status.durationMillis);
  };

  async togglePlayPause(): Promise<void> {
    if (!this.sound) return;
    if (this.isPlaying) {
      await this.sound.pauseAsync();
      this.isPlaying = false;
    } else {
      await this.sound.playAsync();
      this.isPlaying = true;
    }
    this.notify();
  }

  async seekTo(positionMillis: number): Promise<void> {
    if (!this.sound) return;
    await this.sound.setPositionAsync(Math.max(0, positionMillis));
  }

  async skipForward(seconds: number = 15): Promise<void> {
    if (!this.sound) return;
    const status = await this.sound.getStatusAsync();
    if (status.isLoaded) {
      await this.seekTo(status.positionMillis + seconds * 1000);
    }
  }

  async skipBackward(seconds: number = 15): Promise<void> {
    if (!this.sound) return;
    const status = await this.sound.getStatusAsync();
    if (status.isLoaded) {
      await this.seekTo(status.positionMillis - seconds * 1000);
    }
  }

  async setSpeed(speed: number): Promise<void> {
    this.currentProfile.speed = speed;
    if (this.sound) {
      await this.sound.setRateAsync(speed, true);
    }
    this.notify();
  }

  async playNext(): Promise<void> {
    if (this.playlist.length === 0) return;
    let nextIndex = (this.currentIndex + 1) % this.playlist.length;
    const nextTrack = this.playlist[nextIndex];
    if (nextTrack) {
      // Note: l'URL du serveur sera récupérée depuis le contexte d'appel
    }
  }

  addListener(listener: PlaybackListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(posMillis: number = 0, durMillis: number = 0): void {
    const payload = {
      isPlaying: this.isPlaying,
      positionMillis: posMillis,
      durationMillis: durMillis,
      currentTrack: this.currentTrack,
      speed: this.currentProfile.speed
    };
    this.listeners.forEach(cb => cb(payload));
  }
}

export const audioPlayer = new AudioPlayerService();
