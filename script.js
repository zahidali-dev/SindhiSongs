// ====== SELECT ELEMENTS ======
const audio = document.getElementById("mainAudio");
const playBtn = document.getElementById("playBtn");
const playIcon = document.getElementById("playIcon");
const prevBtn = document.querySelector(".control-btn.prev");
const nextBtn = document.querySelector(".control-btn.next");
const progressBar = document.querySelector(".progress-bar");
const currentTimeEl = document.querySelector(".current-time");
const totalTimeEl = document.querySelector(".total-time");
const volumeSlider = document.querySelector(".control-range");
const volumeIcon = document.getElementById('volumeIcon');
const searchInput = document.getElementById('searchInput');
const addTrackBtn = document.getElementById('addTrackBtn');
const fileInput = document.getElementById('fileInput');
const modal = document.getElementById('mediaModal');
const modalVideo = document.getElementById('modalVideo');
const modalClose = document.getElementById('modalClose');
const shuffleBtn = document.getElementById('shuffleBtn');
const repeatBtn = document.getElementById('repeatBtn');
const categoryFilter = document.getElementById('categoryFilter');

let isPlaying = false;
let isShuffled = false;
let repeatMode = 'off'; // 'off', 'all', 'one'

// current media element (audio or modal video)
let currentMedia = audio;
// currently active track id (for highlighting and per-row progress)
let activeTrackId = null;

// session-only uploaded tracks (temporary in-memory)
const sessionTracks = [];
// saved tracks (persisted metadata); files may be stored in IndexedDB and referenced by fileId
let savedTracks = [];

// helper: IndexedDB for file blobs
function openDB(){
  return new Promise((res, rej)=>{
    const r = indexedDB.open('sindhi_db', 1);
    r.onupgradeneeded = (e)=>{
      const db = e.target.result;
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
    };
    r.onsuccess = ()=>res(r.result);
    r.onerror = ()=>rej(r.error);
  });
}

async function saveFileToDB(file){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction('files','readwrite');
    const store = tx.objectStore('files');
    const id = 'f_' + Date.now() + '_' + Math.floor(Math.random()*1000);
    const rec = { id, name: file.name, mime: file.type, blob: file };
    const req = store.add(rec);
    req.onsuccess = ()=>{ res(id); };
    req.onerror = ()=>{ rej(req.error); };
  });
}

async function getFileRecordById(id){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction('files','readonly');
    const store = tx.objectStore('files');
    const req = store.get(id);
    req.onsuccess = ()=>{ res(req.result || null); };
    req.onerror = ()=>rej(req.error);
  });
}

async function getFileURLById(id){
  const rec = await getFileRecordById(id);
  if (!rec) return null;
  return URL.createObjectURL(rec.blob);
}

function saveSavedTracksToStorage(){ localStorage.setItem('sindhi_saved_tracks', JSON.stringify(savedTracks)); }
function loadSavedTracksFromStorage(){ try{ const raw = localStorage.getItem('sindhi_saved_tracks'); savedTracks = raw? JSON.parse(raw): []; }catch(e){ savedTracks = []; } }

function combinedTracks(){ return [...savedTracks, ...sessionTracks, ...TRACKS]; }

// DEFAULT TRACKS (includes files you added in Assets)
const TRACKS = [
  { id: 'sadam', title: 'Sadam', artist: 'Unknown', src: './Assets/sadam.mp3', cover: './Assets/card1img.jpeg', category: 'folk' },
  { id: 'rajab', title: 'Rajab', artist: 'Unknown', src: './Assets/rajab.mp3', cover: './Assets/card2img.jpeg', category: 'classical' },
  { id: 't1', title: 'Sindhi Song 1', artist: 'Unknown', src: './Assets/rajab.mp3', cover: './Assets/card1img.jpeg', category: 'modern' },
  { id: 't2', title: 'Sindhi Song 2', artist: 'Artist 2', src: './Assets/sadam.mp3', cover: './Assets/card2img.jpeg', category: 'devotional' },
  { id: 't3', title: 'Sindhi Song 3', artist: 'Artist 3', src: './Assets/rajab.mp3', cover: './Assets/card3img.jpeg', category: 'pop' }
];

// basic player controls
let activePlaylistId = null;
let activeTrackIndex = null;

function updatePlayIcon(){
  if (!playIcon) return;
  if (isPlaying){ playIcon.classList.remove('fa-play'); playIcon.classList.add('fa-pause'); playBtn.setAttribute('aria-pressed','true'); }
  else { playIcon.classList.remove('fa-pause'); playIcon.classList.add('fa-play'); playBtn.setAttribute('aria-pressed','false'); }
}

// safe play helper that handles the Promise returned by currentMedia.play()
async function playAudio(){
  if (!currentMedia) return;
  try{
    const p = currentMedia.play();
    if (p && p.then) await p;
    isPlaying = true;
    updatePlayIcon();
    // Update track row icon to pause
    if (activeTrackId) {
      const row = document.querySelector(`.track-item[data-id="${activeTrackId}"]`);
      if (row) {
        const btn = row.querySelector('.btn-play i');
        if (btn) btn.className = 'fa-solid fa-pause';
      }
    }
  }catch(err){
    console.error('media.play() failed', err);
    isPlaying = false;
    updatePlayIcon();
    // Don't show alert - just log the error
    console.warn('Playback failed - file may not exist or format not supported');
  }
}
function pauseAudio(){ 
  if (currentMedia) currentMedia.pause(); 
  isPlaying=false; 
  updatePlayIcon(); 
  // Update track row icons but keep highlight
  if (activeTrackId) {
    const row = document.querySelector(`.track-item[data-id="${activeTrackId}"]`);
    if (row) {
      const btn = row.querySelector('.btn-play i');
      if (btn) btn.className = 'fa-solid fa-play';
    }
  }
}

if (playBtn) playBtn.addEventListener('click', async ()=>{ console.log('playBtn clicked; currentMedia.src=', currentMedia?.src); if (!currentMedia || !currentMedia.src) return; if (isPlaying){ pauseAudio(); } else { await playAudio(); } });

// progress and time
// progress and time (bound to `currentMedia` via handlers)
progressBar.addEventListener('input', (e)=>{ if (currentMedia) currentMedia.currentTime = e.target.value; });
volumeSlider.addEventListener('input', (e)=>{ 
  if (currentMedia) currentMedia.volume = Math.min(Math.max(Number(e.target.value)/100,0),1); 
  updateVolumeIcon();
});
// initialize volumes
try{ audio.volume = Math.min(Math.max(Number(volumeSlider.value)/100,0),1); modalVideo.volume = audio.volume; updateVolumeIcon(); }catch(e){}

// Volume icon updater
function updateVolumeIcon(){
  if (!volumeIcon) return;
  const vol = Number(volumeSlider.value);
  volumeIcon.className = 'fa-solid ' + (vol === 0 ? 'fa-volume-xmark' : vol < 50 ? 'fa-volume-low' : 'fa-volume-high');
}

// Volume icon click to mute/unmute
if (volumeIcon) {
  let previousVolume = 80;
  volumeIcon.addEventListener('click', ()=>{
    const currentVol = Number(volumeSlider.value);
    if (currentVol === 0) {
      // Unmute: restore previous volume
      volumeSlider.value = previousVolume;
    } else {
      // Mute: save current and set to 0
      previousVolume = currentVol;
      volumeSlider.value = 0;
    }
    if (currentMedia) currentMedia.volume = Math.min(Math.max(Number(volumeSlider.value)/100,0),1);
    updateVolumeIcon();
  });
}

// debug: log media lifecycle events
function attachDebugLogs(el, name){ if (!el) return; ['play','playing','pause','ended','waiting','stalled','canplay','canplaythrough','error'].forEach(evt=>{ el.addEventListener(evt, (ev)=>{ console.log(`media:${name} event:`, evt, ev, el.currentSrc || el.src, el.readyState, el.paused); }); }); }
attachDebugLogs(audio,'audio'); attachDebugLogs(modalVideo,'modalVideo');

// Format helper
function formatTime(sec){ if (!sec || isNaN(sec)) return '00:00'; const m=Math.floor(sec/60); const s=Math.floor(sec%60); return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`; }

// named handlers so we can attach/detach for audio or video
function onLoadedMetadata(){ progressBar.max = Math.floor(this.duration || 0); totalTimeEl.textContent = formatTime(this.duration); }
function onTimeUpdate(){
  const cur = Math.floor(this.currentTime || 0);
  progressBar.value = cur;
  currentTimeEl.textContent = formatTime(this.currentTime);
  
  // update per-track mini progress if we have an active track
  if (activeTrackId && currentMedia === audio) {
    if (currentMedia.duration && !isNaN(currentMedia.duration) && currentMedia.duration > 0) {
      const pct = (this.currentTime / this.duration) * 100;
      updateTrackProgress(activeTrackId, pct);
    } else {
      console.warn('⚠️ Duration not available:', currentMedia.duration);
    }
  }
}
async function onEnded(){
  // Set progress to 100% when track ends
  if (activeTrackId) {
    updateTrackProgress(activeTrackId, 100);
  }
  
  // if video modal ended, just close modal
  if (this === modalVideo){ closeModalVideo(); isPlaying=false; updatePlayIcon(); return; }
  
  // Handle repeat modes
  if (repeatMode === 'one') {
    // Repeat current track
    if (currentMedia) {
      currentMedia.currentTime = 0;
      await playAudio();
      return;
    }
  }
  
  // audio playlist behavior
  if (activePlaylistId){ 
    const pl=playlists[activePlaylistId]; 
    if (!pl||!pl.tracks.length) return; 
    
    if (repeatMode === 'all') {
      // Continue to next track, loop back to start
      activeTrackIndex = (activeTrackIndex==null)?0:activeTrackIndex+1; 
      if (activeTrackIndex>=pl.tracks.length) activeTrackIndex=0;
      await playPlaylistAt(activePlaylistId, activeTrackIndex);
    } else {
      // Normal behavior: advance once, stop at end
      activeTrackIndex = (activeTrackIndex==null)?0:activeTrackIndex+1; 
      if (activeTrackIndex>=pl.tracks.length){ 
        activeTrackIndex=0; 
        pauseAudio(); 
        return; 
      } 
      await playPlaylistAt(activePlaylistId, activeTrackIndex);
    }
  }
  else { isPlaying=false; updatePlayIcon(); progressBar.value=0; currentTimeEl.textContent='00:00'; }
  // Clear per-row progress for the active track
  try{ clearActiveTrack(); }catch(e){}
}
function onMediaError(e){ 
  console.error('Media element error', this.error, e); 
  if (this.error) {
    const errorMessages = {
      1: 'MEDIA_ERR_ABORTED - The user canceled the audio.',
      2: 'MEDIA_ERR_NETWORK - A network error occurred.',
      3: 'MEDIA_ERR_DECODE - The audio is corrupted or not supported.',
      4: 'MEDIA_ERR_SRC_NOT_SUPPORTED - The audio format is not supported or file not found.'
    };
    const msg = errorMessages[this.error.code] || 'Unknown error';
    console.error('Error code', this.error.code, ':', msg);
    console.error('Current src:', this.currentSrc || this.src);
  }
}

// initial media handlers will be attached via switchToMedia

// keyboard
if (playBtn) playBtn.addEventListener('keydown', (e)=>{ if (e.key===' '||e.key==='Enter'){ e.preventDefault(); playBtn.click(); } });

// Playlist & UI elements
const tracksListEl = document.getElementById('tracksList');
const playlistsEl = document.getElementById('playlists');
const createPlaylistBtn = document.getElementById('createPlaylistBtn');
const newPlaylistNameInput = document.getElementById('newPlaylistName');

let playlists = {};

function loadPlaylists(){ try{ const raw = localStorage.getItem('sindhi_playlists'); playlists = raw? JSON.parse(raw): {}; }catch(e){ playlists = {}; } if (!Object.keys(playlists).length){ const id='pl_default'; playlists[id]={name:'My Playlist', tracks:[TRACKS[0].id]}; activePlaylistId=id; savePlaylists(); } }
function savePlaylists(){ localStorage.setItem('sindhi_playlists', JSON.stringify(playlists)); }

function renderPlaylists(){ if (!playlistsEl) return; playlistsEl.innerHTML=''; Object.keys(playlists).forEach(id=>{ const li=document.createElement('li'); li.className='playlist-item'; li.textContent=playlists[id].name; li.dataset.id=id; if (id===activePlaylistId) li.classList.add('active'); li.addEventListener('click', ()=>{ activePlaylistId=id; activeTrackIndex=0; renderPlaylists(); renderPlaylistTracks(); }); playlistsEl.appendChild(li); }); }
function initPlaylistsUI(){ if (!createPlaylistBtn) return; createPlaylistBtn.addEventListener('click', ()=>{ const name=(newPlaylistNameInput.value||'').trim(); if (!name) return alert('Enter playlist name'); const id='pl_'+Date.now(); playlists[id]={name,tracks:[]}; newPlaylistNameInput.value=''; savePlaylists(); renderPlaylists(); }); }

// render tracks list (combined)
function renderTracks(){
  if (!tracksListEl) return;
  tracksListEl.innerHTML='';
  const list = combinedTracks();
  list.forEach(t=>{
    const div=document.createElement('div');
    div.className='track-item';
    div.dataset.id = t.id;
    const cover = t.cover || './Assets/card1img.jpeg';
    const categoryBadge = t.category ? `<span class="category-badge">${t.category}</span>` : '';
    div.innerHTML = `
    <img src="${cover}" alt="${t.title}" class="track-cover">
    <div class="track-meta">
      <div class="track-name">${t.title} ${categoryBadge}</div>
      <div class="track-artist">${t.artist||''}</div>
      <div class="track-progress"><div class="track-progress-bar"></div></div>
    </div>
    <div class="track-actions">
      <button class="btn-play small" data-id="${t.id}"><i class="fa-solid fa-play"></i></button>
      <button class="btn-add small" data-id="${t.id}"><i class="fa-solid fa-plus"></i></button>
    </div>`;
    tracksListEl.appendChild(div);
  });

  // bind events
  document.querySelectorAll('.btn-play').forEach(btn=>{ 
    btn.onclick = async ()=>{ 
      const trackId = btn.dataset.id;
      // If clicking on currently playing track, toggle pause
      if (activeTrackId === trackId && isPlaying) {
        pauseAudio();
      } else if (activeTrackId === trackId && !isPlaying) {
        await playAudio();
      } else {
        await playSingleTrackById(trackId); 
      }
    }; 
  });
  document.querySelectorAll('.btn-add').forEach(btn=>{ btn.onclick = ()=>{ addTrackToActivePlaylist(btn.dataset.id); }; });
  
  // Add click handlers to progress bars for seeking
  document.querySelectorAll('.track-progress').forEach(progressEl => {
    progressEl.onclick = (e) => {
      const trackId = progressEl.closest('.track-item').dataset.id;
      // Only allow seeking on the currently playing track
      if (trackId !== activeTrackId || !currentMedia) return;
      
      const rect = progressEl.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const percent = (clickX / rect.width) * 100;
      const newTime = (percent / 100) * currentMedia.duration;
      
      if (!isNaN(newTime) && newTime >= 0 && newTime <= currentMedia.duration) {
        currentMedia.currentTime = newTime;
        updateTrackProgress(trackId, percent);
        console.log(`⏩ Seeked to ${percent.toFixed(1)}% (${formatTime(newTime)})`);
      }
    };
    progressEl.style.cursor = 'pointer';
  });
}

function highlightPlaying(id){
  document.querySelectorAll('.track-item').forEach(el=>{
    if (!id) { 
      el.classList.remove('playing'); 
      // Reset play buttons
      const btn = el.querySelector('.btn-play i');
      if (btn) { btn.className = 'fa-solid fa-play'; }
      return; 
    }
    if (el.dataset.id === id) {
      el.classList.add('playing');
      // Change to pause icon
      const btn = el.querySelector('.btn-play i');
      if (btn) { btn.className = 'fa-solid fa-pause'; }
    } else {
      el.classList.remove('playing');
      // Change to play icon
      const btn = el.querySelector('.btn-play i');
      if (btn) { btn.className = 'fa-solid fa-play'; }
    }
  });
}

// Update now playing section at bottom
function updateNowPlaying(track){
  if (!track) return;
  const coverEl = document.querySelector('.now-playing .cover');
  const titleEl = document.querySelector('.now-playing .track-title');
  const artistEl = document.querySelector('.now-playing .track-artist');
  
  if (coverEl) coverEl.src = track.cover || './Assets/card1img.jpeg';
  if (titleEl) titleEl.textContent = track.title || 'Unknown';
  if (artistEl) artistEl.textContent = track.artist || 'Unknown Artist';
}

function addTrackToActivePlaylist(trackId){ if (!activePlaylistId) return alert('Select or create a playlist first'); const pl = playlists[activePlaylistId]; if (!pl.tracks.includes(trackId)) pl.tracks.push(trackId); savePlaylists(); renderPlaylistTracks(); }

function renderPlaylistTracks(){ const existing = document.querySelector('.playlist-tracks'); if (existing) existing.remove(); const container = document.createElement('div'); container.className='playlist-tracks'; const pl = playlists[activePlaylistId]; const title = document.createElement('h3'); title.textContent = pl? `Playlist: ${pl.name}`: 'No playlist'; container.appendChild(title); const ul = document.createElement('ul'); ul.className='playlist-track-list'; (pl?.tracks||[]).forEach((tid,idx)=>{ const track = combinedTracks().find(t=>t.id===tid); const li=document.createElement('li'); li.className='playlist-track-item'; li.innerHTML = `<span>${track?.title||tid}</span><div><button class="btn-play small" data-id="${tid}"><i class="fa-solid fa-play"></i></button> <button class="btn-remove small" data-index="${idx}"><i class="fa-solid fa-trash"></i></button></div>`; ul.appendChild(li); }); container.appendChild(ul); tracksListEl.parentNode.insertBefore(container, tracksListEl.nextSibling);
  container.querySelectorAll('.btn-play').forEach(b=>b.addEventListener('click', async ()=>{
    const trackId = b.dataset.id;
    if (activeTrackId === trackId && isPlaying) {
      pauseAudio();
    } else if (activeTrackId === trackId && !isPlaying) {
      await playAudio();
    } else {
      await playFromPlaylistId(trackId);
    }
  }));
  container.querySelectorAll('.btn-remove').forEach(b=>b.addEventListener('click', ()=>{ const idx = Number(b.dataset.index); playlists[activePlaylistId].tracks.splice(idx,1); savePlaylists(); renderPlaylistTracks(); }));
}



// Resolve relative URLs and ensure proper encoding for local/relative paths
function resolveUrl(path){
  try{
    if (!path) return path;
    // if already has a scheme (http:, https:, blob:, data:, etc.) return as-is
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(path)) return path;
    // otherwise resolve relative to current location (and encode spaces)
    const resolved = new URL(path, location.href).href;
    console.log('Resolved path:', path, '->', resolved);
    return resolved;
  }catch(e){ 
    console.error('URL resolution failed for:', path, e);
    return path; 
  }
}

// switch the playbar control to a different media element (audio or modalVideo)
function switchToMedia(media){
  if (!media) return;
  if (currentMedia === media) return;
  // detach handlers from previous
  try{
    currentMedia.removeEventListener('loadedmetadata', onLoadedMetadata);
    currentMedia.removeEventListener('timeupdate', onTimeUpdate);
    currentMedia.removeEventListener('ended', onEnded);
    currentMedia.removeEventListener('error', onMediaError);
  }catch(e){}
  currentMedia = media;
  // attach handlers to new
  currentMedia.addEventListener('loadedmetadata', onLoadedMetadata);
  currentMedia.addEventListener('timeupdate', onTimeUpdate);
  currentMedia.addEventListener('ended', onEnded);
  currentMedia.addEventListener('error', onMediaError);
  // sync UI
  try{ progressBar.max = Math.floor(currentMedia.duration || 0); progressBar.value = Math.floor(currentMedia.currentTime || 0); totalTimeEl.textContent = formatTime(currentMedia.duration); currentTimeEl.textContent = formatTime(currentMedia.currentTime); volumeSlider.value = Math.round((currentMedia.volume||0)*100); }catch(e){}
  isPlaying = !currentMedia.paused;
  updatePlayIcon();
}

// clear activeTrackId and per-row progress when pausing/stopping
function clearActiveTrack(){
  if (activeTrackId){ try{ updateTrackProgress(activeTrackId, 0); }catch(e){}
    activeTrackId = null;
  }
  try{ highlightPlaying(null); }catch(e){}
}

function updateTrackProgress(id, percent){
  if (!id) {
    console.warn('⚠️ No track ID provided to updateTrackProgress');
    return;
  }
  
  const row = document.querySelector(`.track-item[data-id="${id}"]`);
  if (!row) {
    console.warn(`❌ Track row not found for ID: "${id}"`);
    return;
  }
  
  const progressContainer = row.querySelector('.track-progress');
  if (!progressContainer) {
    console.warn(`❌ Progress container not found for track: ${id}`);
    return;
  }
  
  const bar = row.querySelector('.track-progress-bar');
  if (!bar) {
    console.warn(`❌ Progress bar element not found for track: ${id}`);
    return;
  }
  
  const finalPercent = Math.min(100, Math.max(0, percent));
  bar.style.width = finalPercent + '%';
  bar.style.display = 'block';
  
  // Log every 10%
  if (finalPercent % 10 < 1 || finalPercent > 99) {
    console.log(`✅ Progress: ${finalPercent.toFixed(1)}% - Track: ${id}`);
  }
}

// safer version: resolves URLs and handles DB blobs
async function playSingleTrackById(id){
  const t = findTrackById(id);
  if (!t) return;
  console.log('🎵 Playing:', t.title);

  // if track stored in DB
  if (t.fileId){
    const fileUrl = await getFileURLById(t.fileId);
    if (!fileUrl){ console.error('No blob URL for fileId', t.fileId); return; }
    if (t.mime && t.mime.startsWith('video')){ openModalVideo(fileUrl); switchToMedia(modalVideo); return; }
    
    audio.src = resolveUrl(fileUrl);
    switchToMedia(audio);
    activeTrackId = t.id;
    highlightPlaying(t.id);
    updateNowPlaying(t);
    updateTrackProgress(t.id, 0); // Reset progress
    audio.load();
    await playAudio();
    return;
  }

  if (t.src){
    const isVideo = /(\.mp4|\.webm|\.ogg)$/i.test(t.src) || (t.mime && t.mime.startsWith('video'));
    const src = resolveUrl(t.src);
    if (isVideo){ openModalVideo(src); switchToMedia(modalVideo); return; }
    
    console.log('Loading from:', src);
    audio.src = src;
    switchToMedia(audio);
    activeTrackId = t.id;
    highlightPlaying(t.id);
    updateNowPlaying(t);
    updateTrackProgress(t.id, 0); // Reset progress
    audio.load();
    await playAudio();
    return;
  }
}

// attach handlers to audio initially
switchToMedia(audio);

async function playFromPlaylistId(id){ const pl = playlists[activePlaylistId]; if (!pl) return; const idx = pl.tracks.indexOf(id); if (idx===-1) return; activeTrackIndex = idx; await playPlaylistAt(activePlaylistId, activeTrackIndex); }

async function playPlaylistAt(playlistId, index){ const pl = playlists[playlistId]; if (!pl || !pl.tracks[index]) return; const tid = pl.tracks[index]; await playSingleTrackById(tid); }

function findTrackById(id){ return sessionTracks.find(t=>t.id===id) || savedTracks.find(t=>t.id===id) || TRACKS.find(t=>t.id===id); }

// prev/next
prevBtn.addEventListener('click', ()=>{ if (activePlaylistId){ const pl=playlists[activePlaylistId]; if (!pl||!pl.tracks.length) return; activeTrackIndex = (activeTrackIndex>0)?activeTrackIndex-1:0; playPlaylistAt(activePlaylistId, activeTrackIndex); } else if (currentMedia) currentMedia.currentTime=0; });
nextBtn.addEventListener('click', ()=>{ 
  if (activePlaylistId){ 
    const pl=playlists[activePlaylistId]; 
    if (!pl||!pl.tracks.length) return; 
    
    if (isShuffled) {
      // Random next track
      activeTrackIndex = Math.floor(Math.random() * pl.tracks.length);
    } else {
      // Sequential next
      activeTrackIndex = (activeTrackIndex==null)?0:activeTrackIndex+1; 
      if (activeTrackIndex>=pl.tracks.length) activeTrackIndex=0;
    }
    playPlaylistAt(activePlaylistId, activeTrackIndex); 
  } else if (currentMedia) currentMedia.currentTime = currentMedia.duration || 0; 
});

// Shuffle button
if (shuffleBtn) {
  shuffleBtn.addEventListener('click', ()=>{
    isShuffled = !isShuffled;
    shuffleBtn.setAttribute('aria-pressed', isShuffled ? 'true' : 'false');
    shuffleBtn.style.color = isShuffled ? 'var(--accent)' : '';
    shuffleBtn.style.opacity = isShuffled ? '1' : '';
    shuffleBtn.title = isShuffled ? 'Shuffle On' : 'Shuffle Off';
  });
}

// Repeat button
if (repeatBtn) {
  repeatBtn.addEventListener('click', ()=>{
    // Cycle through: off -> all -> one -> off
    if (repeatMode === 'off') {
      repeatMode = 'all';
      repeatBtn.setAttribute('data-mode', 'all');
      repeatBtn.title = 'Repeat All';
      repeatBtn.style.color = 'var(--accent)';
      repeatBtn.style.opacity = '1';
    } else if (repeatMode === 'all') {
      repeatMode = 'one';
      repeatBtn.setAttribute('data-mode', 'one');
      repeatBtn.title = 'Repeat One';
      repeatBtn.innerHTML = '<i class="fa-solid fa-repeat"></i><span style="font-size:0.65rem;position:absolute;margin-top:10px">1</span>';
    } else {
      repeatMode = 'off';
      repeatBtn.setAttribute('data-mode', 'off');
      repeatBtn.title = 'Repeat Off';
      repeatBtn.innerHTML = '<i class="fa-solid fa-repeat"></i>';
      repeatBtn.style.color = '';
      repeatBtn.style.opacity = '';
    }
    repeatBtn.setAttribute('aria-pressed', repeatMode !== 'off' ? 'true' : 'false');
  });
}

// when track ends advance in playlist
// NOTE: ended/error events are handled by named handlers attached to `currentMedia` via switchToMedia

// Search handling
if (searchInput){
  searchInput.addEventListener('input', (e)=>{
    const q=(e.target.value||'').trim().toLowerCase();
    const selectedCategory = categoryFilter ? categoryFilter.value : 'all';
    let items = combinedTracks().filter(t=> (t.title||'').toLowerCase().includes(q) || (t.artist||'').toLowerCase().includes(q));
    
    // Apply category filter
    if (selectedCategory !== 'all') {
      items = items.filter(t => t.category === selectedCategory);
    }
    
    tracksListEl.innerHTML='';
    items.forEach(t=>{
      const div=document.createElement('div');
      div.className='track-item';
      div.dataset.id = t.id;
      const cover=t.cover||'./Assets/card1img.jpeg';
      const categoryBadge = t.category ? `<span class="category-badge">${t.category}</span>` : '';
      div.innerHTML = `
        <img src="${cover}" alt="${t.title}" class="track-cover">
        <div class="track-meta">
          <div class="track-name">${t.title} ${categoryBadge}</div>
          <div class="track-artist">${t.artist||''}</div>
          <div class="track-progress"><div class="track-progress-bar"></div></div>
        </div>
        <div class="track-actions">
          <button class="btn-play small" data-id="${t.id}"><i class="fa-solid fa-play"></i></button>
          <button class="btn-add small" data-id="${t.id}"><i class="fa-solid fa-plus"></i></button>
        </div>`;
      tracksListEl.appendChild(div);
    });
    document.querySelectorAll('.btn-play').forEach(btn=>btn.addEventListener('click', async ()=>{
      const trackId = btn.dataset.id;
      if (activeTrackId === trackId && isPlaying) {
        pauseAudio();
      } else if (activeTrackId === trackId && !isPlaying) {
        await playAudio();
      } else {
        await playSingleTrackById(trackId);
      }
    }));
    document.querySelectorAll('.btn-add').forEach(btn=>btn.addEventListener('click', ()=>addTrackToActivePlaylist(btn.dataset.id)));    
    // Add click handlers to progress bars for seeking
    document.querySelectorAll('.track-progress').forEach(progressEl => {
      progressEl.onclick = (e) => {
        const trackId = progressEl.closest('.track-item').dataset.id;
        if (trackId !== activeTrackId || !currentMedia) return;
        
        const rect = progressEl.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const percent = (clickX / rect.width) * 100;
        const newTime = (percent / 100) * currentMedia.duration;
        
        if (!isNaN(newTime) && newTime >= 0 && newTime <= currentMedia.duration) {
          currentMedia.currentTime = newTime;
          updateTrackProgress(trackId, percent);
          console.log(`⏩ Seeked to ${percent.toFixed(1)}% (${formatTime(newTime)})`);
        }
      };
      progressEl.style.cursor = 'pointer';
    });    
    // Add click handlers to progress bars for seeking
    document.querySelectorAll('.track-progress').forEach(progressEl => {
      progressEl.onclick = (e) => {
        const trackId = progressEl.closest('.track-item').dataset.id;
        if (trackId !== activeTrackId || !currentMedia) return;
        
        const rect = progressEl.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const percent = (clickX / rect.width) * 100;
        const newTime = (percent / 100) * currentMedia.duration;
        
        if (!isNaN(newTime) && newTime >= 0 && newTime <= currentMedia.duration) {
          currentMedia.currentTime = newTime;
          updateTrackProgress(trackId, percent);
          console.log(`⏩ Seeked to ${percent.toFixed(1)}% (${formatTime(newTime)})`);
        }
      };
      progressEl.style.cursor = 'pointer';
    });
  });
}

// Category filter handling
if (categoryFilter) {
  categoryFilter.addEventListener('change', (e)=>{
    const selectedCategory = e.target.value;
    const searchQuery = searchInput ? searchInput.value.trim().toLowerCase() : '';
    
    let items = combinedTracks();
    
    // Apply search filter
    if (searchQuery) {
      items = items.filter(t=> (t.title||'').toLowerCase().includes(searchQuery) || (t.artist||'').toLowerCase().includes(searchQuery));
    }
    
    // Apply category filter
    if (selectedCategory !== 'all') {
      items = items.filter(t => t.category === selectedCategory);
    }
    
    tracksListEl.innerHTML='';
    items.forEach(t=>{
      const div=document.createElement('div');
      div.className='track-item';
      div.dataset.id = t.id;
      const cover=t.cover||'./Assets/card1img.jpeg';
      const categoryBadge = t.category ? `<span class="category-badge">${t.category}</span>` : '';
      div.innerHTML = `
        <img src="${cover}" alt="${t.title}" class="track-cover">
        <div class="track-meta">
          <div class="track-name">${t.title} ${categoryBadge}</div>
          <div class="track-artist">${t.artist||''}</div>
          <div class="track-progress"><div class="track-progress-bar"></div></div>
        </div>
        <div class="track-actions">
          <button class="btn-play small" data-id="${t.id}"><i class="fa-solid fa-play"></i></button>
          <button class="btn-add small" data-id="${t.id}"><i class="fa-solid fa-plus"></i></button>
        </div>`;
      tracksListEl.appendChild(div);
    });
    document.querySelectorAll('.btn-play').forEach(btn=>btn.addEventListener('click', async ()=>{
      const trackId = btn.dataset.id;
      if (activeTrackId === trackId && isPlaying) {
        pauseAudio();
      } else if (activeTrackId === trackId && !isPlaying) {
        await playAudio();
      } else {
        await playSingleTrackById(trackId);
      }
    }));
    document.querySelectorAll('.btn-add').forEach(btn=>btn.addEventListener('click', ()=>addTrackToActivePlaylist(btn.dataset.id)));
  });
}

// Add track by file (persist to IndexedDB) or by URL (persist metadata)
if (fileInput && addTrackBtn){ 
  addTrackBtn.addEventListener('click', ()=>{ fileInput.click(); }); 
  fileInput.addEventListener('change', async (e)=>{ 
    const files = Array.from(e.target.files||[]); 
    for (let f of files){ 
      if (!f.type.startsWith('audio') && !f.type.startsWith('video')) continue; 
      
      // Prompt for category
      const category = prompt('Select category for "' + f.name + '":\n1. Folk\n2. Classical\n3. Modern\n4. Devotional\n5. Pop\n\nEnter number (1-5):', '1');
      const categoryMap = {'1': 'folk', '2': 'classical', '3': 'modern', '4': 'devotional', '5': 'pop'};
      const selectedCategory = categoryMap[category] || 'folk';
      
      try{ 
        const fileId = await saveFileToDB(f); 
        const id = 's_'+Date.now()+'_'+Math.floor(Math.random()*1000); 
        savedTracks.unshift({ 
          id, 
          title: f.name, 
          artist:'', 
          fileId, 
          mime: f.type, 
          cover:'./Assets/card1img.jpeg',
          category: selectedCategory
        }); 
        saveSavedTracksToStorage(); 
      }catch(err){ 
        console.error('Save file failed', err); 
      } 
    } 
    renderTracks(); 
  }); 
}

// add by URL via right-click (context menu) on Add Track button
if (addTrackBtn){ 
  addTrackBtn.addEventListener('contextmenu', (e)=>{ 
    e.preventDefault(); 
    const url = prompt('Enter audio/video URL (http(s)...)'); 
    if (!url) return; 
    
    // Prompt for category
    const category = prompt('Select category:\n1. Folk\n2. Classical\n3. Modern\n4. Devotional\n5. Pop\n\nEnter number (1-5):', '1');
    const categoryMap = {'1': 'folk', '2': 'classical', '3': 'modern', '4': 'devotional', '5': 'pop'};
    const selectedCategory = categoryMap[category] || 'folk';
    
    const id = 's_' + Date.now(); 
    const title = url.split('/').pop().split('?')[0]; 
    savedTracks.unshift({ 
      id, 
      title, 
      artist:'', 
      src: url, 
      cover: './Assets/card1img.jpeg',
      category: selectedCategory
    }); 
    saveSavedTracksToStorage(); 
    renderTracks(); 
  }); 
}

// Modal handlers
function openModalVideo(url){ if (!modal) return; modal.classList.add('open'); modal.setAttribute('aria-hidden','false'); modalVideo.src = url; try{ clearActiveTrack(); }catch(e){} switchToMedia(modalVideo); modalVideo.play().catch(()=>{}); }
function closeModalVideo(){ if (!modal) return; modal.classList.remove('open'); modal.setAttribute('aria-hidden','true'); try{ modalVideo.pause(); }catch(e){} if (modalVideo.src) { try{ URL.revokeObjectURL(modalVideo.src); }catch(e){} modalVideo.removeAttribute('src'); } switchToMedia(audio); }
if (modalClose) modalClose.addEventListener('click', closeModalVideo); if (modal) modal.addEventListener('click', (e)=>{ if (e.target===modal) closeModalVideo(); });

// init saved tracks & playlists
loadSavedTracksFromStorage(); loadPlaylists(); initPlaylistsUI(); renderPlaylists(); renderTracks(); renderPlaylistTracks();

// Diagnostic: Test if audio files are accessible
console.log('Testing audio file accessibility...');
console.log('Current location:', location.href);
console.log('Expected audio paths:');
TRACKS.forEach(t => {
  if (t.src) {
    const resolved = resolveUrl(t.src);
    console.log(`  ${t.title}: ${resolved}`);
  }
});
