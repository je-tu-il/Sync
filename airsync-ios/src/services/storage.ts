import AsyncStorage from '@react-native-async-storage/async-storage';

class StorageService {
  private memCache: Map<string, string> = new Map();

  async setItem(key: string, value: string): Promise<void> {
    try {
      this.memCache.set(key, value);
      await AsyncStorage.setItem(key, value);
    } catch (err) {
      console.warn('Storage write error:', err);
    }
  }

  async getItem(key: string): Promise<string | null> {
    try {
      if (this.memCache.has(key)) {
        return this.memCache.get(key) || null;
      }
      const val = await AsyncStorage.getItem(key);
      if (val !== null) {
        this.memCache.set(key, val);
      }
      return val;
    } catch (err) {
      console.warn('Storage read error:', err);
      return this.memCache.get(key) || null;
    }
  }

  async setObject<T>(key: string, value: T): Promise<void> {
    await this.setItem(key, JSON.stringify(value));
  }

  async getObject<T>(key: string, defaultValue: T): Promise<T> {
    const raw = await this.getItem(key);
    if (!raw) return defaultValue;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return defaultValue;
    }
  }

  async removeItem(key: string): Promise<void> {
    this.memCache.delete(key);
    await AsyncStorage.removeItem(key);
  }
}

export const storage = new StorageService();
