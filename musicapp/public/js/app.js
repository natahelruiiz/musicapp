/* ═══════════════════════════════════════════════
   SoundWave — Lógica del reproductor
   ═══════════════════════════════════════════════ */

// ── Estado global ────────────────────────────────
let songs        = [];
let filtered     = [];
let currentIndex = -1;
let shuffle      = false;
let repeat       = false;
let isSeeking    = false;

// ── Referencias DOM ──────────────────────────────
const audio        = document.getElementById('audioPlayer');
const songList     = document.getElementById('songList');
const searchInput  = document.getElementById('searchInput');
const songCountEl  = document.getElementById('songCount');
const playerTitle  = document.getElementById('playerTitle');
const playerArtist = document.getElementById('playerArtist');
const miniTitle    = document.getElementById('miniTitle');
const miniArtist   = document.getElementById('miniArtist');
const nowPlayingMini = document.getElementById('nowPlayingMini');
const playerDisc   = document.getElementById('playerDisc');
const playBtn      = document.getElementById('playBtn');
const playIcon     = document.getElementById('playIcon');
const pauseIcon    = document.getElementById('pauseIcon');
const progressBar  = document.getElementById('progressBar');
const progressFill = document.getElementById('progressFill');
const progressThumb= document.getElementById('progressThumb');
const currentTimeEl= document.getElementById('currentTime');
const totalTimeEl  = document.getElementById('totalTime');
const volumeSlider = document.getElementById('volumeSlider');
const toast        = document.getElementById('toast');

// ════════════════════════════════════════════════
//  NAVEGACIÓN DE TABS
// ════════════════════════════════════════════════
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${tab}`).classList.add('active');
  });
});

// ════════════════════════════════════════════════
//  CARGAR CANCIONES
// ════════════════════════════════════════════════
async function loadSongs() {
  try {
    const res  = await fetch('/api/songs');
    songs      = await res.json();
    filtered   = [...songs];
    renderSongs();
    songCountEl.textContent = `${songs.length} canción${songs.length !== 1 ? 'es' : ''}`;
  } catch (err) {
    songList.innerHTML = '<div class="empty-state"><p>Error al cargar las canciones.</p></div>';
  }
}

function renderSongs() {
  if (filtered.length === 0) {
    songList.innerHTML = '<div class="empty-state"><p>No se encontraron canciones.</p><p style="font-size:13px;color:var(--muted)">Sube música desde la pestaña "Subir música".</p></div>';
    return;
  }
  songList.innerHTML = '';
  filtered.forEach((song, idx) => {
    const realIdx = songs.indexOf(song);
    const isPlaying = currentIndex === realIdx;
    const div = document.createElement('div');
    div.className = `song-item${isPlaying ? ' playing' : ''}`;
    div.innerHTML = `
      <div class="song-num">${idx + 1}</div>
      <div class="song-eq" aria-hidden="true">
        <span></span><span></span><span></span>
      </div>
      <div class="song-info">
        <div class="song-title" title="${esc(song.title)}">${esc(song.title)}</div>
        <div class="song-artist">${esc(song.artist)}</div>
      </div>
      <div class="song-duration">${formatTime(song.duration)}</div>
      <button class="song-del" title="Eliminar" aria-label="Eliminar ${esc(song.title)}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
          <path d="M10 11v6M14 11v6M9 6V4h6v2"/>
        </svg>
      </button>
    `;
    div.addEventListener('click', e => {
      if (e.target.closest('.song-del')) return;
      playSong(realIdx);
    });
    div.querySelector('.song-del').addEventListener('click', e => {
      e.stopPropagation();
      deleteSong(song.filename, song.title);
    });
    songList.appendChild(div);
  });
}

// ════════════════════════════════════════════════
//  BÚSQUEDA
// ════════════════════════════════════════════════
searchInput.addEventListener('input', () => {
  const q = searchInput.value.toLowerCase();
  filtered = songs.filter(s =>
    s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)
  );
  renderSongs();
});

// ════════════════════════════════════════════════
//  REPRODUCCIÓN
// ════════════════════════════════════════════════
function playSong(idx) {
  currentIndex = idx;
  const song = songs[idx];
  audio.src = `/audio/${encodeURIComponent(song.filename)}`;
  audio.volume = volumeSlider.value;
  audio.play().catch(() => showToast('No se pudo reproducir la canción.'));

  playerTitle.textContent  = song.title;
  playerArtist.textContent = song.artist;
  miniTitle.textContent    = song.title;
  miniArtist.textContent   = song.artist;
  nowPlayingMini.style.display = 'flex';
  playerDisc.classList.add('spinning');
  setPlayState(true);
  renderSongs();
}

function setPlayState(playing) {
  playIcon.style.display  = playing ? 'none' : 'block';
  pauseIcon.style.display = playing ? 'block' : 'none';
}

playBtn.addEventListener('click', () => {
  if (currentIndex === -1) return;
  if (audio.paused) {
    audio.play();
    playerDisc.classList.add('spinning');
    setPlayState(true);
  } else {
    audio.pause();
    playerDisc.classList.remove('spinning');
    setPlayState(false);
  }
});

// ── Anterior / Siguiente ─────────────────────────
document.getElementById('prevBtn').addEventListener('click', () => {
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  playAdjacent(-1);
});
document.getElementById('nextBtn').addEventListener('click', () => playAdjacent(1));

function playAdjacent(dir) {
  if (songs.length === 0) return;
  let next;
  if (shuffle) {
    do { next = Math.floor(Math.random() * songs.length); } while (songs.length > 1 && next === currentIndex);
  } else {
    next = (currentIndex + dir + songs.length) % songs.length;
  }
  playSong(next);
}

// ── Al terminar una canción ──────────────────────
audio.addEventListener('ended', () => {
  if (repeat) {
    audio.currentTime = 0;
    audio.play();
  } else {
    playAdjacent(1);
  }
});

// ── Shuffle / Repeat ─────────────────────────────
document.getElementById('shuffleBtn').addEventListener('click', function() {
  shuffle = !shuffle;
  this.classList.toggle('active', shuffle);
});
document.getElementById('repeatBtn').addEventListener('click', function() {
  repeat = !repeat;
  this.classList.toggle('active', repeat);
});

// ── Volumen ──────────────────────────────────────
volumeSlider.addEventListener('input', () => { audio.volume = volumeSlider.value; });

// ════════════════════════════════════════════════
//  BARRA DE PROGRESO
// ════════════════════════════════════════════════
audio.addEventListener('timeupdate', () => {
  if (isSeeking || !audio.duration) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  progressFill.style.width  = pct + '%';
  progressThumb.style.left  = pct + '%';
  currentTimeEl.textContent = formatTime(Math.floor(audio.currentTime));
});

audio.addEventListener('loadedmetadata', () => {
  totalTimeEl.textContent = formatTime(Math.floor(audio.duration));
});

progressBar.addEventListener('click', e => {
  const rect = progressBar.getBoundingClientRect();
  const pct  = (e.clientX - rect.left) / rect.width;
  audio.currentTime = pct * audio.duration;
});

progressBar.addEventListener('mousedown', () => { isSeeking = true; });
window.addEventListener('mouseup', () => { isSeeking = false; });

// ════════════════════════════════════════════════
//  ELIMINAR CANCIÓN
// ════════════════════════════════════════════════
async function deleteSong(filename, title) {
  if (!confirm(`¿Eliminar "${title}"?`)) return;
  try {
    await fetch(`/api/songs/${encodeURIComponent(filename)}`, { method: 'DELETE' });
    if (songs[currentIndex]?.filename === filename) {
      audio.pause();
      audio.src = '';
      currentIndex = -1;
      playerTitle.textContent = 'Selecciona una canción';
      playerArtist.textContent = '—';
      playerDisc.classList.remove('spinning');
      setPlayState(false);
      nowPlayingMini.style.display = 'none';
    }
    showToast(`"${title}" eliminada.`);
    await loadSongs();
  } catch {
    showToast('Error al eliminar la canción.');
  }
}

// ════════════════════════════════════════════════
//  SUBIR CANCIONES
// ════════════════════════════════════════════════
const fileInput  = document.getElementById('fileInput');
const uploadZone = document.getElementById('uploadZone');
const uploadQueue= document.getElementById('uploadQueue');
const browseBtn  = document.getElementById('browseBtn');

browseBtn.addEventListener('click', () => fileInput.click());

uploadZone.addEventListener('click', e => {
  if (e.target === browseBtn || e.target === uploadZone || e.target.closest('.upload-zone') && !e.target.closest('.link-text')) {
    fileInput.click();
  }
});

// Drag & drop
uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('dragover'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener('drop', e => {
  e.preventDefault();
  uploadZone.classList.remove('dragover');
  handleFiles([...e.dataTransfer.files]);
});

fileInput.addEventListener('change', () => handleFiles([...fileInput.files]));

function handleFiles(files) {
  files.forEach(uploadFile);
  fileInput.value = '';
}

async function uploadFile(file) {
  const item = document.createElement('div');
  item.className = 'upload-item';
  item.innerHTML = `
    <div class="upload-item-name">${esc(file.name)}</div>
    <div class="upload-progress"><div class="upload-progress-fill" style="width:0%"></div></div>
    <div class="upload-item-status">Subiendo…</div>
  `;
  uploadQueue.prepend(item);

  const fill   = item.querySelector('.upload-progress-fill');
  const status = item.querySelector('.upload-item-status');

  const formData = new FormData();
  formData.append('audio', file);

  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/upload');

  xhr.upload.addEventListener('progress', e => {
    if (e.lengthComputable) {
      const pct = Math.round((e.loaded / e.total) * 100);
      fill.style.width = pct + '%';
      status.textContent = pct + '%';
    }
  });

  xhr.onload = async () => {
    if (xhr.status === 200) {
      item.classList.add('done');
      status.textContent = '✓ Subida';
      fill.style.width = '100%';
      await loadSongs();
    } else {
      item.classList.add('error');
      status.textContent = 'Error';
      showToast(`Error al subir ${file.name}`);
    }
  };

  xhr.onerror = () => {
    item.classList.add('error');
    status.textContent = 'Sin conexión';
  };

  xhr.send(formData);
}

// ════════════════════════════════════════════════
//  UTILIDADES
// ════════════════════════════════════════════════
function formatTime(secs) {
  if (!secs || isNaN(secs)) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function esc(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

// ── Teclado ──────────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); playBtn.click(); }
  if (e.code === 'ArrowRight') audio.currentTime = Math.min(audio.duration, audio.currentTime + 10);
  if (e.code === 'ArrowLeft')  audio.currentTime = Math.max(0, audio.currentTime - 10);
});

// ── Inicializar ──────────────────────────────────
loadSongs();
