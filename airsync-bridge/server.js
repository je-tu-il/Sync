const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

// Configuration des dossiers à synchroniser
const CONFIG = {
  port: 8765,
  folders: {
    notes: 'E:\\Reste\\Docs\\Notes',
    podcasts: 'E:\\Reste\\Podcast',
    music: 'E:\\Musique'
  },
  deviceName: os.hostname() || 'Windows-Sync-PC'
};

// Obtenir l'adresse IP locale pour la détection de proximité
function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

// Calcul du hash SHA-256 d'un fichier pour contrôle d'intégrité bit-à-bit
function calculateFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(filePath)) {
      return reject(new Error('Fichier introuvable'));
    }
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', err => reject(err));
  });
}

// Scan récursif d'un dossier
function scanDirectory(baseDir, currentSubdir = '') {
  const fullPath = path.join(baseDir, currentSubdir);
  if (!fs.existsSync(fullPath)) return [];
  
  const entries = fs.readdirSync(fullPath, { withFileTypes: true });
  let results = [];

  for (const entry of entries) {
    // Ignorer les dossiers système ou temporaires
    if (entry.name === '.git' || entry.name === '.stfolder' || entry.name === '$RECYCLE.BIN') continue;

    const relPath = path.join(currentSubdir, entry.name).replace(/\\/g, '/');
    const entryFullPath = path.join(fullPath, entry.name);

    if (entry.isDirectory()) {
      results.push({
        name: entry.name,
        path: relPath,
        type: 'directory',
        children: scanDirectory(baseDir, relPath)
      });
    } else {
      try {
        const stats = fs.statSync(entryFullPath);
        results.push({
          name: entry.name,
          path: relPath,
          type: 'file',
          size: stats.size,
          mtime: stats.mtimeMs,
          ext: path.extname(entry.name).toLowerCase()
        });
      } catch (err) {
        // En cas d'erreur de lecture
      }
    }
  }
  return results;
}

// Handler HTTP
const server = http.createServer(async (req, res) => {
  // En-têtes CORS pour autoriser l'app mobile Expo
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  // 1. Découverte & Statut de proximité
  if (pathname === '/api/status' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'online',
      protocol: 'AirSync-P2P-v1',
      deviceName: CONFIG.deviceName,
      ip: getLocalIpAddress(),
      port: CONFIG.port,
      integrityCheck: 'SHA-256',
      folders: {
        notes: { path: CONFIG.folders.notes, exists: fs.existsSync(CONFIG.folders.notes) },
        podcasts: { path: CONFIG.folders.podcasts, exists: fs.existsSync(CONFIG.folders.podcasts) },
        music: { path: CONFIG.folders.music, exists: fs.existsSync(CONFIG.folders.music) }
      }
    }));
    return;
  }

  // 2. Exploration de l'arborescence du coffre Obsidian
  if (pathname === '/api/vault/tree' && req.method === 'GET') {
    const tree = scanDirectory(CONFIG.folders.notes);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      root: CONFIG.folders.notes,
      tree: tree
    }));
    return;
  }

  // 3. Lecture directe d'une note Obsidian avec calcul SHA-256
  if (pathname === '/api/vault/file' && req.method === 'GET') {
    const relPath = url.searchParams.get('path');
    if (!relPath) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Chemin manquant' }));
      return;
    }

    const safePath = path.normalize(path.join(CONFIG.folders.notes, relPath));
    if (!safePath.startsWith(path.normalize(CONFIG.folders.notes))) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Accès interdit' }));
      return;
    }

    if (!fs.existsSync(safePath)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Fichier non trouvé' }));
      return;
    }

    try {
      const content = fs.readFileSync(safePath, 'utf8');
      const sha256 = await calculateFileSha256(safePath);
      res.writeHead(200, {
        'Content-Type': 'text/markdown; charset=utf-8',
        'X-File-SHA256': sha256
      });
      res.end(content);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 4. Liste des pistes audio multimédia (Podcasts ou Musique)
  if (pathname === '/api/media/list' && req.method === 'GET') {
    const type = url.searchParams.get('type') || 'podcasts';
    const baseDir = type === 'music' ? CONFIG.folders.music : CONFIG.folders.podcasts;

    if (!fs.existsSync(baseDir)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ tracks: [] }));
      return;
    }

    const files = fs.readdirSync(baseDir, { withFileTypes: true });
    const audioExts = ['.mp3', '.m4a', '.aac', '.wav', '.flac', '.ogg'];
    const tracks = [];

    for (const f of files) {
      if (f.isFile()) {
        const ext = path.extname(f.name).toLowerCase();
        if (audioExts.includes(ext)) {
          const filePath = path.join(baseDir, f.name);
          const stats = fs.statSync(filePath);
          tracks.push({
            id: crypto.createHash('md5').update(f.name).digest('hex').substring(0, 12),
            name: path.basename(f.name, ext),
            filename: f.name,
            size: stats.size,
            mtime: stats.mtimeMs,
            type: type
          });
        }
      }
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      folderType: type,
      folderPath: baseDir,
      count: tracks.length,
      tracks: tracks
    }));
    return;
  }

  // 5. Streaming de fichier audio avec support du range (reprise, seek fluide)
  if (pathname === '/api/media/stream' && req.method === 'GET') {
    const type = url.searchParams.get('type') || 'podcasts';
    const filename = url.searchParams.get('file');
    if (!filename) {
      res.writeHead(400);
      res.end('Nom de fichier manquant');
      return;
    }

    const baseDir = type === 'music' ? CONFIG.folders.music : CONFIG.folders.podcasts;
    const safePath = path.normalize(path.join(baseDir, filename));

    if (!safePath.startsWith(path.normalize(baseDir)) || !fs.existsSync(safePath)) {
      res.writeHead(404);
      res.end('Piste audio non trouvée');
      return;
    }

    const stat = fs.statSync(safePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = (end - start) + 1;
      const file = fs.createReadStream(safePath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'audio/mpeg',
      };
      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'audio/mpeg',
        'Accept-Ranges': 'bytes',
      };
      res.writeHead(200, head);
      fs.createReadStream(safePath).pipe(res);
    }
    return;
  }

  // 6. Point de terminaison de vérification d'intégrité SHA-256
  if (pathname === '/api/verify' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      try {
        const data = JSON.parse(body);
        const { folderType, relPath, clientHash } = data;
        const baseDir = folderType === 'notes' ? CONFIG.folders.notes : (folderType === 'music' ? CONFIG.folders.music : CONFIG.folders.podcasts);
        const safePath = path.normalize(path.join(baseDir, relPath));

        if (!fs.existsSync(safePath)) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ verified: false, error: 'Fichier absent sur le serveur' }));
          return;
        }

        const serverHash = await calculateFileSha256(safePath);
        const verified = clientHash ? (serverHash.toLowerCase() === clientHash.toLowerCase()) : true;

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          verified: verified,
          serverHash: serverHash,
          clientHash: clientHash,
          path: relPath,
          timestamp: Date.now()
        }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Route 404
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Route non trouvée' }));
});

server.listen(CONFIG.port, '0.0.0.0', () => {
  const localIp = getLocalIpAddress();
  console.log('====================================================');
  console.log(`🚀 AirSync Windows Companion Bridge Actif !`);
  console.log(`📡 Écoute sur : http://${localIp}:${CONFIG.port}`);
  console.log(`📁 Coffre Obsidian : ${CONFIG.folders.notes}`);
  console.log(`🎙️ Dossier Podcasts : ${CONFIG.folders.podcasts}`);
  console.log(`🔒 Intégrité : Contrôle d'intégrité SHA-256 activé`);
  console.log('====================================================');
});
