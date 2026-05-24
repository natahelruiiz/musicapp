const express = require('express');
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const mm      = require('music-metadata');

const app  = express();
const PORT = process.env.PORT || 3000;
const UPLOADS_DIR = path.join(__dirname, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);

// ── Multer: guardar archivos de audio ──────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename:    (req, file, cb) => {
    const safe = Date.now() + '-' + file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, safe);
  }
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = ['audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/wav', 'audio/flac', 'audio/aac'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Solo se aceptan archivos de audio (mp3, ogg, wav, flac, aac)'));
  },
  limits: { fileSize: 100 * 1024 * 1024 } // 100 MB máx por canción
});

app.use(express.static(path.join(__dirname, 'public')));

// ── API: listar canciones ──────────────────────────────────────────────────
app.get('/api/songs', async (req, res) => {
  try {
    const files = fs.readdirSync(UPLOADS_DIR).filter(f =>
      /\.(mp3|ogg|wav|flac|aac)$/i.test(f)
    );
    const songs = await Promise.all(files.map(async (file, i) => {
      const filePath = path.join(UPLOADS_DIR, file);
      let title = file.replace(/^\d+-/, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ');
      let artist = 'Desconocido';
      let duration = 0;
      try {
        const meta = await mm.parseFile(filePath, { duration: true });
        if (meta.common.title)  title  = meta.common.title;
        if (meta.common.artist) artist = meta.common.artist;
        if (meta.format.duration) duration = Math.round(meta.format.duration);
      } catch (_) {}
      return { id: i + 1, filename: file, title, artist, duration };
    }));
    res.json(songs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── API: subir canción ─────────────────────────────────────────────────────
app.post('/api/upload', upload.single('audio'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se recibió ningún archivo.' });
  res.json({ message: 'Canción subida con éxito.', filename: req.file.filename });
});

// ── API: eliminar canción ──────────────────────────────────────────────────
app.delete('/api/songs/:filename', (req, res) => {
  const filePath = path.join(UPLOADS_DIR, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Archivo no encontrado.' });
  fs.unlinkSync(filePath);
  res.json({ message: 'Canción eliminada.' });
});

// ── Streaming de audio ─────────────────────────────────────────────────────
app.get('/audio/:filename', (req, res) => {
  const filePath = path.join(UPLOADS_DIR, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).send('No encontrado.');

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts  = range.replace(/bytes=/, '').split('-');
    const start  = parseInt(parts[0], 10);
    const end    = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunkSize = end - start + 1;
    const fileStream = fs.createReadStream(filePath, { start, end });
    res.writeHead(206, {
      'Content-Range':  `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges':  'bytes',
      'Content-Length': chunkSize,
      'Content-Type':   'audio/mpeg',
    });
    fileStream.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type':   'audio/mpeg',
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

app.listen(PORT, () => {
  console.log(`🎵 Servidor de música corriendo en http://localhost:${PORT}`);
});
