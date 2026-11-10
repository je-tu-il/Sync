import * as Crypto from 'expo-crypto';
import { IntegrityVerificationResult } from '../types';

class IntegrityChecker {
  // Calculer le hash SHA-256 d'un texte ou d'une chaîne
  async calculateTextSha256(text: string): Promise<string> {
    return await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      text,
      { encoding: Crypto.CryptoEncoding.HEX }
    );
  }

  // Vérifier la conformité entre le hash local et le hash du serveur Windows
  verifyHashMatch(
    localHash: string,
    remoteHash: string,
    filePath: string
  ): IntegrityVerificationResult {
    const cleanLocal = localHash.trim().toLowerCase();
    const cleanRemote = remoteHash.trim().toLowerCase();
    const verified = cleanLocal === cleanRemote;

    return {
      verified,
      path: filePath,
      serverHash: cleanRemote,
      clientHash: cleanLocal,
      timestamp: Date.now(),
      error: verified ? undefined : `Divergence d'intégrité détectée pour ${filePath} : local=${cleanLocal.substring(0, 10)}... distant=${cleanRemote.substring(0, 10)}...`
    };
  }

  // Vérifier un fichier avec le serveur Windows via son point de terminaison /api/verify
  async verifyWithServer(
    serverUrl: string,
    folderType: string,
    relPath: string,
    clientHash?: string
  ): Promise<IntegrityVerificationResult> {
    try {
      const response = await fetch(`${serverUrl}/api/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderType, relPath, clientHash })
      });

      if (!response.ok) {
        throw new Error(`Erreur HTTP serveur : ${response.status}`);
      }

      const data = await response.json();
      return {
        verified: data.verified,
        path: relPath,
        serverHash: data.serverHash,
        clientHash: clientHash,
        timestamp: Date.now()
      };
    } catch (err: any) {
      return {
        verified: false,
        path: relPath,
        serverHash: '',
        clientHash: clientHash,
        timestamp: Date.now(),
        error: err.message || 'Impossible de joindre le serveur de vérification'
      };
    }
  }
}

export const integrityChecker = new IntegrityChecker();
