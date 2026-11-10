export type FolderType = 'notes' | 'podcasts' | 'music';

export interface VaultTreeItem {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  mtime?: number;
  ext?: string;
  children?: VaultTreeItem[];
}

export interface NoteFrontmatter {
  title?: string;
  tags?: string[];
  date?: string;
  [key: string]: any;
}

export interface ParsedNote {
  raw: string;
  title: string;
  frontmatter: NoteFrontmatter;
  wikilinks: string[]; // e.g. ["Tech and co", "Ia.txt"]
  tags: string[];
  contentWithoutFrontmatter: string;
}

export interface AudioTrack {
  id: string;
  name: string;
  filename: string;
  size: number;
  mtime: number;
  type: 'podcasts' | 'music';
  url?: string;
}

export interface TrackProgress {
  trackId: string;
  filename: string;
  positionMillis: number;
  durationMillis: number;
  percentage: number;
  lastPlayed: number;
  completed: boolean;
}

export interface PlayerProfile {
  id: string;
  name: string;
  icon: string;
  folderType: 'podcasts' | 'music';
  speed: number;       // e.g. 1.0 or 1.75
  shuffle: boolean;     // true for music, false for podcasts
  description: string;
}

export interface SyncHostStatus {
  online: boolean;
  deviceName: string;
  ip: string;
  port: number;
  protocol: string;
  integrityCheck: string;
}

export interface IntegrityVerificationResult {
  verified: boolean;
  path: string;
  serverHash: string;
  clientHash?: string;
  timestamp: number;
  error?: string;
}
