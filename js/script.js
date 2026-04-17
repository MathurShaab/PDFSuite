/**
 * PDF Suite — script.js
 * Author: Jatin Mathur
 * All PDF operations run 100% client-side using pdf-lib and jsPDF.
 * No file is ever uploaded to any server.
 */

/* =============================================
   GLOBAL STATE & HELPERS
   ============================================= */

const { PDFDocument, degrees, rgb, StandardFonts, PageSizes } = PDFLib;

/** Show a toast notification */
function toast(msg, type = 'default', duration = 3000) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show ' + type;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.className = 'toast'; }, duration);
}

/** Format bytes to human-readable size */
function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

/** Read a File as ArrayBuffer */
function readAsArrayBuffer(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = rej;
    fr.readAsArrayBuffer(file);
  });
}

/** Read a File as DataURL */
function readAsDataURL(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });
}

/** Download a Uint8Array as a file */
function downloadBytes(bytes, filename) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

/** Set progress bar value (0–100) */
function setProgress(wrapId, value) {
  const bar = document.querySelector('#' + wrapId + ' .progress-bar');
  if (bar) bar.style.width = value + '%';
}

/** Build a drop zone HTML snippet */
function dropZoneHTML(id, accept, multiple = false, label = 'Drop file here or tap to browse') {
  return `
    <div class="drop-zone" id="${id}">
      <input type="file" accept="${accept}" ${multiple ? 'multiple' : ''} id="${id}Input" />
      <div class="drop-zone-icon">📁</div>
      <p>${label}</p>
      <small>Supported: ${accept.replace(/\./g, '').replace(/,/g, ', ')}</small>
    </div>`;
}

/** Render a file list */
function renderFileList(files, containerId, onRemove) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';
  files.forEach((file, i) => {
    const item = document.createElement('div');
    item.className = 'file-item fade-in';
    item.innerHTML = `
      <span class="file-item-icon">${file.name.endsWith('.pdf') ? '📄' : '🖼️'}</span>
      <span class="file-item-name" title="${file.name}">${file.name}</span>
      <span class="file-item-size">${formatSize(file.size)}</span>
      <button class="file-item-remove" title="Remove">✕</button>`;
    item.querySelector('.file-item-remove').addEventListener('click', () => onRemove(i));
    container.appendChild(item);
  });
}

/** Wire drag-and-drop events to a drop zone */
function wireDragDrop(zoneId, onFiles) {
  const zone = document.getElementById(zoneId);
  if (!zone) return;
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const files = Array.from(e.dataTransfer.files);
    if (files.length) onFiles(files);
  });
  const input = zone.querySelector('input[type="file"]');
  if (input) input.addEventListener('change', () => onFiles(Array.from(input.files)));
}

/** Show success result box */
function showResult(boxId, title, msg) {
  const box = document.getElementById(boxId);
  if (!box) return;
  box.innerHTML = `<div class="result-icon">✅</div><h4>${title}</h4><p>${msg}</p>`;
  box.className = 'result-box show fade-in';
}

/* =============================================
   MODAL SYSTEM
   ============================================= */

const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modalTitle');
const modalBody = document.getElementById('modalBody');

function openModal(title, bodyHTML) {
  modalTitle.textContent = title;
  modalBody.innerHTML = bodyHTML;
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modal.classList.remove('active');
  document.body.style.overflow = '';
}

document.getElementById('modalClose').addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

/* =============================================
   DARK MODE TOGGLE
   ============================================= */

const darkToggle = document.getElementById('darkToggle');
const darkIcon = document.getElementById('darkIcon');

function applyTheme(dark) {
  document.body.classList.toggle('dark-mode', dark);
  document.body.classList.toggle('light-mode', !dark);
  darkIcon.textContent = dark ? '☀️' : '🌙';
  localStorage.setItem('theme', dark ? 'dark' : 'light');
}

// Load saved theme
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
  applyTheme(true);
}

darkToggle.addEventListener('click', () => applyTheme(!document.body.classList.contains('dark-mode')));

/* =============================================
   TOOL CARD ROUTER
   ============================================= */

document.querySelectorAll('.tool-card').forEach(card => {
  function activate() { TOOLS[card.dataset.tool]?.open(); }
  card.addEventListener('click', activate);
  card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
});

/* =============================================
   TOOLS OBJECT — Each tool has an open() method
   ============================================= */

const TOOLS = {};

/* ─────────────────────────────────────────────
   1. PDF SCANNER (Images → PDF)
   ───────────────────────────────────────────── */
TOOLS.scanner = {
  files: [],
  open() {
    this.files = [];
    openModal('📷 PDF Scanner', `
      ${dropZoneHTML('scannerZone', '.jpg,.jpeg,.png,.webp,.bmp', true, 'Drop images here (JPG, PNG, WEBP)')}
      <div class="file-list" id="scannerList"></div>
      <div id="scannerResult" class="result-box"></div>
      <div class="progress-wrap hidden" id="scannerProgress"><div class="progress-bar"></div></div>
      <button class="btn btn-primary" id="scannerBtn" disabled>
        <span>Convert to PDF</span>
      </button>
    `);
    wireDragDrop('scannerZone', files => this.addFiles(files));
    document.getElementById('scannerBtn').addEventListener('click', () => this.process());
  },
  addFiles(newFiles) {
    const valid = newFiles.filter(f => f.type.startsWith('image/'));
    if (!valid.length) return toast('Please select image files only.', 'error');
    this.files.push(...valid);
    this.render();
  },
  render() {
    renderFileList(this.files, 'scannerList', i => { this.files.splice(i, 1); this.render(); });
    document.getElementById('scannerBtn').disabled = this.files.length === 0;
  },
  async process() {
    if (!this.files.length) return;
    const btn = document.getElementById('scannerBtn');
    btn.innerHTML = '<div class="spinner"></div><span>Converting…</span>';
    btn.disabled = true;
    const prog = document.getElementById('scannerProgress');
    prog.classList.remove('hidden');
    try {
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ unit: 'px', format: 'a4', compress: true });
      const W = pdf.internal.pageSize.getWidth();
      const H = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < this.files.length; i++) {
        setProgress('scannerProgress', Math.round((i / this.files.length) * 90));
        if (i > 0) pdf.addPage();
        const dataUrl = await readAsDataURL(this.files[i]);
        const ext = this.files[i].type.split('/')[1].toUpperCase().replace('JPEG','JPG');
        // Scale image to fit page
        const img = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = dataUrl; });
        const ratio = Math.min(W / img.width, H / img.height);
        const iw = img.width * ratio, ih = img.height * ratio;
        const x = (W - iw) / 2, y = (H - ih) / 2;
        pdf.addImage(dataUrl, ext === 'WEBP' ? 'PNG' : ext, x, y, iw, ih);
      }
      setProgress('scannerProgress', 100);
      pdf.save('scanned-document.pdf');
      showResult('scannerResult', 'PDF Created!', `${this.files.length} image(s) merged into PDF.`);
      toast('PDF saved successfully!', 'success');
    } catch (err) {
      console.error(err);
      toast('Error creating PDF: ' + err.message, 'error');
    } finally {
      btn.innerHTML = '<span>Convert to PDF</span>';
      btn.disabled = false;
    }
  }
};

/* ─────────────────────────────────────────────
   2. PDF MERGER
   ───────────────────────────────────────────── */
TOOLS.merger = {
  files: [],
  open() {
    this.files = [];
    openModal('🔗 Merge PDFs', `
      ${dropZoneHTML('mergerZone', '.pdf', true, 'Drop PDF files here (select 2 or more)')}
      <div class="file-list" id="mergerList"></div>
      <p class="text-sm">Files will be merged in the order shown above.</p>
      <div id="mergerResult" class="result-box"></div>
      <div class="progress-wrap hidden" id="mergerProgress"><div class="progress-bar"></div></div>
      <button class="btn btn-primary" id="mergerBtn" disabled>
        <span>Merge PDFs</span>
      </button>
    `);
    wireDragDrop('mergerZone', files => this.addFiles(files));
    document.getElementById('mergerBtn').addEventListener('click', () => this.process());
  },
  addFiles(newFiles) {
    const valid = newFiles.filter(f => f.type === 'application/pdf' || f.name.endsWith('.pdf'));
    if (!valid.length) return toast('Please select PDF files only.', 'error');
    this.files.push(...valid);
    this.render();
  },
  render() {
    renderFileList(this.files, 'mergerList', i => { this.files.splice(i, 1); this.render(); });
    document.getElementById('mergerBtn').disabled = this.files.length < 2;
  },
  async process() {
    if (this.files.length < 2) return toast('Please add at least 2 PDF files.', 'warning');
    const btn = document.getElementById('mergerBtn');
    btn.innerHTML = '<div class="spinner"></div><span>Merging…</span>';
    btn.disabled = true;
    document.getElementById('mergerProgress').classList.remove('hidden');
    try {
      const merged = await PDFDocument.create();
      for (let i = 0; i < this.files.length; i++) {
        setProgress('mergerProgress', Math.round((i / this.files.length) * 90));
        const ab = await readAsArrayBuffer(this.files[i]);
        const doc = await PDFDocument.load(ab, { ignoreEncryption: true });
        const pages = await merged.copyPages(doc, doc.getPageIndices());
        pages.forEach(p => merged.addPage(p));
      }
      setProgress('mergerProgress', 100);
      const bytes = await merged.save();
      downloadBytes(bytes, 'merged-document.pdf');
      showResult('mergerResult', 'Merge Complete!', `${this.files.length} PDFs merged (${formatSize(bytes.length)}).`);
      toast('Merged PDF saved!', 'success');
    } catch (err) {
      console.error(err);
      toast('Error merging PDFs. Make sure files are not password-protected.', 'error');
    } finally {
      btn.innerHTML = '<span>Merge PDFs</span>';
      btn.disabled = false;
    }
  }
};

/* ─────────────────────────────────────────────
   3. PDF SPLITTER
   ───────────────────────────────────────────── */
TOOLS.splitter = {
  file: null,
  open() {
    this.file = null;
    openModal('✂️ Split PDF', `
      ${dropZoneHTML('splitterZone', '.pdf', false, 'Drop a PDF to split')}
      <div id="splitterInfo" class="info-box hidden"></div>
      <div class="form-group">
        <label>Split Mode</label>
        <select class="form-select" id="splitMode">
          <option value="all">Split into individual pages</option>
          <option value="range">Split by page range (e.g. 1-3, 4-6)</option>
        </select>
      </div>
      <div class="form-group hidden" id="rangeGroup">
        <label>Page Ranges (comma-separated, e.g. 1-3, 4-7, 8-10)</label>
        <input class="form-input" id="splitRange" type="text" placeholder="1-3, 4-6, 7-10" />
      </div>
      <div id="splitterResult" class="result-box"></div>
      <div class="progress-wrap hidden" id="splitterProgress"><div class="progress-bar"></div></div>
      <button class="btn btn-primary" id="splitterBtn" disabled>
        <span>Split PDF</span>
      </button>
    `);
    wireDragDrop('splitterZone', files => this.setFile(files[0]));
    document.getElementById('splitMode').addEventListener('change', e => {
      document.getElementById('rangeGroup').classList.toggle('hidden', e.target.value !== 'range');
    });
    document.getElementById('splitterBtn').addEventListener('click', () => this.process());
  },
  async setFile(file) {
    if (!file?.name.endsWith('.pdf')) return toast('Please select a PDF file.', 'error');
    this.file = file;
    try {
      const ab = await readAsArrayBuffer(file);
      const doc = await PDFDocument.load(ab, { ignoreEncryption: true });
      const info = document.getElementById('splitterInfo');
      info.textContent = `✅ "${file.name}" — ${doc.getPageCount()} pages, ${formatSize(file.size)}`;
      info.classList.remove('hidden');
      document.getElementById('splitterBtn').disabled = false;
    } catch { toast('Could not read PDF. It may be encrypted.', 'error'); }
  },
  async process() {
    if (!this.file) return;
    const mode = document.getElementById('splitMode').value;
    const btn = document.getElementById('splitterBtn');
    btn.innerHTML = '<div class="spinner"></div><span>Splitting…</span>';
    btn.disabled = true;
    document.getElementById('splitterProgress').classList.remove('hidden');
    try {
      const ab = await readAsArrayBuffer(this.file);
      const srcDoc = await PDFDocument.load(ab, { ignoreEncryption: true });
      const totalPages = srcDoc.getPageCount();
      let ranges = [];

      if (mode === 'all') {
        ranges = Array.from({ length: totalPages }, (_, i) => [i]);
      } else {
        const raw = document.getElementById('splitRange').value.trim();
        if (!raw) return toast('Please enter page ranges.', 'warning');
        for (const part of raw.split(',')) {
          const [s, e] = part.trim().split('-').map(n => parseInt(n) - 1);
          const end = isNaN(e) ? s : e;
          if (isNaN(s) || s < 0 || end >= totalPages) throw new Error(`Invalid range: ${part.trim()}`);
          ranges.push(Array.from({ length: end - s + 1 }, (_, i) => s + i));
        }
      }

      for (let i = 0; i < ranges.length; i++) {
        setProgress('splitterProgress', Math.round((i / ranges.length) * 100));
        const newDoc = await PDFDocument.create();
        const pages = await newDoc.copyPages(srcDoc, ranges[i]);
        pages.forEach(p => newDoc.addPage(p));
        const bytes = await newDoc.save();
        await new Promise(res => setTimeout(res, 80)); // small delay for UX
        downloadBytes(bytes, `split-part-${i + 1}.pdf`);
      }

      showResult('splitterResult', 'Split Complete!', `Created ${ranges.length} PDF file(s).`);
      toast(`Split into ${ranges.length} file(s)!`, 'success');
    } catch (err) {
      console.error(err);
      toast('Split error: ' + err.message, 'error');
    } finally {
      btn.innerHTML = '<span>Split PDF</span>';
      btn.disabled = false;
    }
  }
};

/* ─────────────────────────────────────────────
   4. EXTRACT PAGES
   ───────────────────────────────────────────── */
TOOLS.extractor = {
  file: null,
  selected: new Set(),
  total: 0,
  open() {
    this.file = null;
    this.selected = new Set();
    this.total = 0;
    openModal('📄 Extract Pages', `
      ${dropZoneHTML('extractZone', '.pdf', false, 'Drop a PDF file')}
      <div id="extractInfo" class="info-box hidden"></div>
      <div id="pagesWrap" class="hidden">
        <p class="text-sm" style="margin-bottom:8px">Tap pages to select/deselect:</p>
        <div class="pages-wrap" id="pagesGrid"></div>
        <div class="form-row mt-8">
          <button class="btn btn-secondary" id="selectAll">Select All</button>
          <button class="btn btn-secondary" id="clearSel">Clear</button>
        </div>
      </div>
      <div id="extractResult" class="result-box"></div>
      <div class="progress-wrap hidden" id="extractProgress"><div class="progress-bar"></div></div>
      <button class="btn btn-primary" id="extractBtn" disabled>
        <span>Extract Selected Pages</span>
      </button>
    `);
    wireDragDrop('extractZone', files => this.setFile(files[0]));
    document.getElementById('extractBtn').addEventListener('click', () => this.process());
  },
  async setFile(file) {
    if (!file?.name.endsWith('.pdf')) return toast('Please select a PDF.', 'error');
    this.file = file;
    this.selected = new Set();
    try {
      const ab = await readAsArrayBuffer(file);
      const doc = await PDFDocument.load(ab, { ignoreEncryption: true });
      this.total = doc.getPageCount();
      const info = document.getElementById('extractInfo');
      info.textContent = `✅ "${file.name}" — ${this.total} pages`;
      info.classList.remove('hidden');
      this.renderPageGrid();
      document.getElementById('pagesWrap').classList.remove('hidden');
      document.getElementById('extractBtn').disabled = false;
      document.getElementById('selectAll').addEventListener('click', () => {
        for (let i = 0; i < this.total; i++) this.selected.add(i);
        this.renderPageGrid();
      });
      document.getElementById('clearSel').addEventListener('click', () => {
        this.selected.clear();
        this.renderPageGrid();
      });
    } catch { toast('Could not read PDF.', 'error'); }
  },
  renderPageGrid() {
    const grid = document.getElementById('pagesGrid');
    if (!grid) return;
    grid.innerHTML = '';
    for (let i = 0; i < this.total; i++) {
      const chip = document.createElement('div');
      chip.className = 'page-chip' + (this.selected.has(i) ? ' selected' : '');
      chip.textContent = 'Page ' + (i + 1);
      chip.addEventListener('click', () => {
        if (this.selected.has(i)) this.selected.delete(i);
        else this.selected.add(i);
        this.renderPageGrid();
      });
      grid.appendChild(chip);
    }
  },
  async process() {
    if (!this.file || this.selected.size === 0) return toast('Select at least one page.', 'warning');
    const btn = document.getElementById('extractBtn');
    btn.innerHTML = '<div class="spinner"></div><span>Extracting…</span>';
    btn.disabled = true;
    document.getElementById('extractProgress').classList.remove('hidden');
    try {
      const ab = await readAsArrayBuffer(this.file);
      const srcDoc = await PDFDocument.load(ab, { ignoreEncryption: true });
      const newDoc = await PDFDocument.create();
      const indices = Array.from(this.selected).sort((a, b) => a - b);
      const pages = await newDoc.copyPages(srcDoc, indices);
      pages.forEach(p => newDoc.addPage(p));
      setProgress('extractProgress', 90);
      const bytes = await newDoc.save();
      setProgress('extractProgress', 100);
      downloadBytes(bytes, 'extracted-pages.pdf');
      showResult('extractResult', 'Pages Extracted!', `${indices.length} page(s) saved as PDF.`);
      toast('Extracted pages saved!', 'success');
    } catch (err) {
      toast('Extraction error: ' + err.message, 'error');
    } finally {
      btn.innerHTML = '<span>Extract Selected Pages</span>';
      btn.disabled = false;
    }
  }
};

/* ─────────────────────────────────────────────
   5. PHOTOS → PDF
   ───────────────────────────────────────────── */
TOOLS.photos2pdf = {
  files: [],
  open() {
    this.files = [];
    openModal('🖼️ Photos → PDF', `
      ${dropZoneHTML('photoZone', '.jpg,.jpeg,.png,.webp,.gif,.bmp', true, 'Drop multiple photos here')}
      <div class="file-list" id="photoList"></div>
      <div class="form-row">
        <div class="form-group">
          <label>Page Size</label>
          <select class="form-select" id="photoSize">
            <option value="A4">A4</option>
            <option value="Letter">US Letter</option>
            <option value="A3">A3</option>
          </select>
        </div>
        <div class="form-group">
          <label>Orientation</label>
          <select class="form-select" id="photoOrient">
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </div>
      </div>
      <div id="photoResult" class="result-box"></div>
      <div class="progress-wrap hidden" id="photoProgress"><div class="progress-bar"></div></div>
      <button class="btn btn-primary" id="photoBtn" disabled>
        <span>Create PDF</span>
      </button>
    `);
    wireDragDrop('photoZone', files => this.addFiles(files));
    document.getElementById('photoBtn').addEventListener('click', () => this.process());
  },
  addFiles(newFiles) {
    const valid = newFiles.filter(f => f.type.startsWith('image/'));
    if (!valid.length) return toast('Please select image files.', 'error');
    this.files.push(...valid);
    this.render();
  },
  render() {
    renderFileList(this.files, 'photoList', i => { this.files.splice(i, 1); this.render(); });
    document.getElementById('photoBtn').disabled = this.files.length === 0;
  },
  async process() {
    if (!this.files.length) return;
    const btn = document.getElementById('photoBtn');
    const size = document.getElementById('photoSize').value;
    const orient = document.getElementById('photoOrient').value;
    btn.innerHTML = '<div class="spinner"></div><span>Creating…</span>';
    btn.disabled = true;
    document.getElementById('photoProgress').classList.remove('hidden');
    try {
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: orient, unit: 'mm', format: size.toLowerCase(), compress: true });
      const W = pdf.internal.pageSize.getWidth();
      const H = pdf.internal.pageSize.getHeight();
      const margin = 8;

      for (let i = 0; i < this.files.length; i++) {
        setProgress('photoProgress', Math.round((i / this.files.length) * 90));
        if (i > 0) pdf.addPage();
        const dataUrl = await readAsDataURL(this.files[i]);
        const ext = (this.files[i].type.split('/')[1] || 'jpeg').toUpperCase().replace('JPEG', 'JPG');
        const img = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = dataUrl; });
        const availW = W - margin * 2, availH = H - margin * 2;
        const ratio = Math.min(availW / img.width, availH / img.height);
        const iw = img.width * ratio, ih = img.height * ratio;
        pdf.addImage(dataUrl, ext === 'WEBP' ? 'PNG' : ext, margin + (availW - iw) / 2, margin + (availH - ih) / 2, iw, ih);
      }
      setProgress('photoProgress', 100);
      pdf.save('photos-to-pdf.pdf');
      showResult('photoResult', 'PDF Created!', `${this.files.length} photos compiled into PDF.`);
      toast('PDF created successfully!', 'success');
    } catch (err) {
      console.error(err);
      toast('Error: ' + err.message, 'error');
    } finally {
      btn.innerHTML = '<span>Create PDF</span>';
      btn.disabled = false;
    }
  }
};

/* ─────────────────────────────────────────────
   6. COMPRESS PDF
   (pdf-lib re-save — removes redundant data)
   ───────────────────────────────────────────── */
TOOLS.compressor = {
  file: null,
  open() {
    this.file = null;
    openModal('🗜️ Compress PDF', `
      ${dropZoneHTML('compressZone', '.pdf', false, 'Drop a PDF file to compress')}
      <div id="compressInfo" class="info-box hidden"></div>
      <div class="info-box">
        ℹ️ Compression removes redundant metadata and re-encodes the PDF structure. Image-heavy PDFs may see limited reduction. For best results, use documents with lots of text or duplicated objects.
      </div>
      <div id="compressResult" class="result-box"></div>
      <div class="progress-wrap hidden" id="compressProgress"><div class="progress-bar"></div></div>
      <button class="btn btn-primary" id="compressBtn" disabled>
        <span>Compress PDF</span>
      </button>
    `);
    wireDragDrop('compressZone', files => this.setFile(files[0]));
    document.getElementById('compressBtn').addEventListener('click', () => this.process());
  },
  async setFile(file) {
    if (!file?.name.endsWith('.pdf')) return toast('Please select a PDF.', 'error');
    this.file = file;
    const info = document.getElementById('compressInfo');
    info.textContent = `✅ "${file.name}" — ${formatSize(file.size)}`;
    info.classList.remove('hidden');
    document.getElementById('compressBtn').disabled = false;
  },
  async process() {
    if (!this.file) return;
    const btn = document.getElementById('compressBtn');
    btn.innerHTML = '<div class="spinner"></div><span>Compressing…</span>';
    btn.disabled = true;
    document.getElementById('compressProgress').classList.remove('hidden');
    try {
      const ab = await readAsArrayBuffer(this.file);
      setProgress('compressProgress', 30);
      const doc = await PDFDocument.load(ab, { ignoreEncryption: true });
      setProgress('compressProgress', 70);
      // Save with object compression enabled
      const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
      setProgress('compressProgress', 100);
      const savings = this.file.size - bytes.length;
      const pct = ((savings / this.file.size) * 100).toFixed(1);
      downloadBytes(bytes, 'compressed.pdf');
      showResult('compressResult', 'Compressed!',
        savings > 0
          ? `Reduced by ${formatSize(savings)} (${pct}% smaller). New size: ${formatSize(bytes.length)}.`
          : `File is already well-optimised. New size: ${formatSize(bytes.length)}.`
      );
      toast('Compressed PDF saved!', 'success');
    } catch (err) {
      toast('Compression error: ' + err.message, 'error');
    } finally {
      btn.innerHTML = '<span>Compress PDF</span>';
      btn.disabled = false;
    }
  }
};

/* ─────────────────────────────────────────────
   7. ROTATE PDF PAGES
   ───────────────────────────────────────────── */
TOOLS.rotator = {
  file: null,
  open() {
    this.file = null;
    openModal('🔄 Rotate PDF', `
      ${dropZoneHTML('rotateZone', '.pdf', false, 'Drop a PDF file to rotate')}
      <div id="rotateInfo" class="info-box hidden"></div>
      <div class="form-group">
        <label>Apply rotation to</label>
        <select class="form-select" id="rotateScope">
          <option value="all">All pages</option>
          <option value="range">Specific page range</option>
        </select>
      </div>
      <div class="form-group hidden" id="rotateRangeGroup">
        <label>Page Range (e.g. 1-3 or just 2)</label>
        <input class="form-input" id="rotateRange" type="text" placeholder="1-3" />
      </div>
      <div class="form-group">
        <label>Rotate Direction</label>
        <div class="rotate-btns">
          <button class="btn btn-secondary" data-deg="90" id="rotateBtn90">↻ 90° Right</button>
          <button class="btn btn-secondary" data-deg="180" id="rotateBtn180">↕ 180°</button>
          <button class="btn btn-secondary" data-deg="270" id="rotateBtn270">↺ 90° Left</button>
        </div>
      </div>
      <div id="rotateResult" class="result-box"></div>
      <div class="progress-wrap hidden" id="rotateProgress"><div class="progress-bar"></div></div>
    `);
    wireDragDrop('rotateZone', files => this.setFile(files[0]));
    document.getElementById('rotateScope').addEventListener('change', e => {
      document.getElementById('rotateRangeGroup').classList.toggle('hidden', e.target.value !== 'range');
    });
    [90, 180, 270].forEach(deg => {
      document.getElementById(`rotateBtn${deg}`).addEventListener('click', () => this.process(deg));
    });
  },
  async setFile(file) {
    if (!file?.name.endsWith('.pdf')) return toast('Please select a PDF.', 'error');
    this.file = file;
    try {
      const ab = await readAsArrayBuffer(file);
      const doc = await PDFDocument.load(ab, { ignoreEncryption: true });
      const info = document.getElementById('rotateInfo');
      info.textContent = `✅ "${file.name}" — ${doc.getPageCount()} pages`;
      info.classList.remove('hidden');
    } catch { toast('Could not read PDF.', 'error'); }
  },
  async process(deg) {
    if (!this.file) return toast('Please upload a PDF first.', 'warning');
    const scope = document.getElementById('rotateScope').value;
    const prog = document.getElementById('rotateProgress');
    prog.classList.remove('hidden');
    try {
      const ab = await readAsArrayBuffer(this.file);
      const doc = await PDFDocument.load(ab, { ignoreEncryption: true });
      const total = doc.getPageCount();
      let indices = [];

      if (scope === 'all') {
        indices = Array.from({ length: total }, (_, i) => i);
      } else {
        const raw = document.getElementById('rotateRange').value.trim();
        const [s, e] = raw.split('-').map(n => parseInt(n) - 1);
        const end = isNaN(e) ? s : e;
        if (isNaN(s) || s < 0 || end >= total) return toast('Invalid page range.', 'error');
        indices = Array.from({ length: end - s + 1 }, (_, i) => s + i);
      }

      indices.forEach(i => {
        const page = doc.getPage(i);
        page.setRotation(degrees((page.getRotation().angle + deg) % 360));
      });
      setProgress('rotateProgress', 90);
      const bytes = await doc.save();
      setProgress('rotateProgress', 100);
      downloadBytes(bytes, 'rotated.pdf');
      showResult('rotateResult', 'Rotation Applied!', `${indices.length} page(s) rotated by ${deg}°.`);
      toast('Rotated PDF saved!', 'success');
    } catch (err) {
      toast('Rotation error: ' + err.message, 'error');
    }
  }
};

/* ─────────────────────────────────────────────
   8. ADD WATERMARK
   ───────────────────────────────────────────── */
TOOLS.watermark = {
  file: null,
  open() {
    this.file = null;
    openModal('💧 Add Watermark', `
      ${dropZoneHTML('wmZone', '.pdf', false, 'Drop a PDF file')}
      <div id="wmInfo" class="info-box hidden"></div>
      <div class="form-group">
        <label>Watermark Text</label>
        <input class="form-input" id="wmText" type="text" placeholder="e.g. CONFIDENTIAL or © Jatin Mathur" value="CONFIDENTIAL" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Font Size</label>
          <div class="slider-wrap">
            <input type="range" class="form-range" id="wmSize" min="20" max="100" value="48" />
            <span class="range-label" id="wmSizeLbl">48</span>
          </div>
        </div>
        <div class="form-group">
          <label>Opacity</label>
          <div class="slider-wrap">
            <input type="range" class="form-range" id="wmOpacity" min="5" max="80" value="25" />
            <span class="range-label" id="wmOpacityLbl">25%</span>
          </div>
        </div>
      </div>
      <div class="form-group">
        <label>Position</label>
        <select class="form-select" id="wmPosition">
          <option value="center">Center (diagonal)</option>
          <option value="top">Top</option>
          <option value="bottom">Bottom</option>
        </select>
      </div>
      <div id="wmResult" class="result-box"></div>
      <div class="progress-wrap hidden" id="wmProgress"><div class="progress-bar"></div></div>
      <button class="btn btn-primary" id="wmBtn" disabled>
        <span>Apply Watermark</span>
      </button>
    `);
    wireDragDrop('wmZone', files => this.setFile(files[0]));
    document.getElementById('wmBtn').addEventListener('click', () => this.process());
    // Live sliders
    const sizeSlider = document.getElementById('wmSize');
    const opSlider = document.getElementById('wmOpacity');
    sizeSlider.addEventListener('input', () => document.getElementById('wmSizeLbl').textContent = sizeSlider.value);
    opSlider.addEventListener('input', () => document.getElementById('wmOpacityLbl').textContent = opSlider.value + '%');
  },
  async setFile(file) {
    if (!file?.name.endsWith('.pdf')) return toast('Please select a PDF.', 'error');
    this.file = file;
    const info = document.getElementById('wmInfo');
    info.textContent = `✅ "${file.name}" — ${formatSize(file.size)}`;
    info.classList.remove('hidden');
    document.getElementById('wmBtn').disabled = false;
  },
  async process() {
    if (!this.file) return;
    const text = document.getElementById('wmText').value.trim() || 'WATERMARK';
    const fontSize = parseInt(document.getElementById('wmSize').value);
    const opacity = parseInt(document.getElementById('wmOpacity').value) / 100;
    const position = document.getElementById('wmPosition').value;
    const btn = document.getElementById('wmBtn');
    btn.innerHTML = '<div class="spinner"></div><span>Applying…</span>';
    btn.disabled = true;
    document.getElementById('wmProgress').classList.remove('hidden');
    try {
      const ab = await readAsArrayBuffer(this.file);
      const doc = await PDFDocument.load(ab, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const pages = doc.getPages();

      for (let i = 0; i < pages.length; i++) {
        setProgress('wmProgress', Math.round((i / pages.length) * 90));
        const page = pages[i];
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(text, fontSize);
        let x, y, angle = 0;

        if (position === 'center') {
          x = (width - textWidth) / 2;
          y = height / 2;
          angle = 35; // diagonal
        } else if (position === 'top') {
          x = (width - textWidth) / 2;
          y = height - fontSize - 20;
        } else {
          x = (width - textWidth) / 2;
          y = 20;
        }

        page.drawText(text, {
          x, y, size: fontSize,
          font,
          color: rgb(0.6, 0.6, 0.6),
          opacity,
          rotate: degrees(angle),
        });
      }
      setProgress('wmProgress', 100);
      const bytes = await doc.save();
      downloadBytes(bytes, 'watermarked.pdf');
      showResult('wmResult', 'Watermark Added!', `"${text}" applied to ${pages.length} page(s).`);
      toast('Watermarked PDF saved!', 'success');
    } catch (err) {
      toast('Watermark error: ' + err.message, 'error');
    } finally {
      btn.innerHTML = '<span>Apply Watermark</span>';
      btn.disabled = false;
    }
  }
};

/* ─────────────────────────────────────────────
   9. PASSWORD PROTECT PDF
   ───────────────────────────────────────────── */
TOOLS.protect = {
  file: null,
  open() {
    this.file = null;
    openModal('🔒 Password Protect PDF', `
      ${dropZoneHTML('protectZone', '.pdf', false, 'Drop a PDF to protect')}
      <div id="protectInfo" class="info-box hidden"></div>
      <div class="info-box">
        ⚠️ <strong>Note:</strong> pdf-lib does not natively support AES PDF encryption. This tool adds a visible access notice page and renames the file. For true password protection, use Adobe Acrobat or an offline tool.
      </div>
      <div class="form-group">
        <label>Password (shown on notice page)</label>
        <input class="form-input" id="protectPwd" type="text" placeholder="Enter your password" />
      </div>
      <div class="form-group">
        <label>Owner Message</label>
        <input class="form-input" id="protectMsg" type="text" placeholder="This document is confidential." value="This document is confidential." />
      </div>
      <div id="protectResult" class="result-box"></div>
      <div class="progress-wrap hidden" id="protectProgress"><div class="progress-bar"></div></div>
      <button class="btn btn-primary" id="protectBtn" disabled>
        <span>Add Protection Notice</span>
      </button>
    `);
    wireDragDrop('protectZone', files => this.setFile(files[0]));
    document.getElementById('protectBtn').addEventListener('click', () => this.process());
  },
  async setFile(file) {
    if (!file?.name.endsWith('.pdf')) return toast('Please select a PDF.', 'error');
    this.file = file;
    const info = document.getElementById('protectInfo');
    info.textContent = `✅ "${file.name}" — ${formatSize(file.size)}`;
    info.classList.remove('hidden');
    document.getElementById('protectBtn').disabled = false;
  },
  async process() {
    if (!this.file) return;
    const pwd = document.getElementById('protectPwd').value.trim();
    const msg = document.getElementById('protectMsg').value.trim() || 'This document is confidential.';
    if (!pwd) return toast('Please enter a password.', 'warning');
    const btn = document.getElementById('protectBtn');
    btn.innerHTML = '<div class="spinner"></div><span>Processing…</span>';
    btn.disabled = true;
    document.getElementById('protectProgress').classList.remove('hidden');
    try {
      const ab = await readAsArrayBuffer(this.file);
      const doc = await PDFDocument.load(ab, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const noticePage = doc.insertPage(0, [595, 842]);
      noticePage.drawText('🔒 PROTECTED DOCUMENT', { x: 80, y: 700, size: 26, font, color: rgb(0.35, 0.1, 0.6) });
      noticePage.drawText(msg, { x: 80, y: 640, size: 14, font: await doc.embedFont(StandardFonts.Helvetica), color: rgb(0.2, 0.2, 0.2) });
      noticePage.drawText('Password: ' + pwd, { x: 80, y: 580, size: 18, font, color: rgb(0.8, 0.1, 0.1) });
      noticePage.drawText('Keep this password safe and share only with authorized users.', { x: 80, y: 530, size: 11, font: await doc.embedFont(StandardFonts.Helvetica), color: rgb(0.5, 0.5, 0.5) });
      setProgress('protectProgress', 80);
      const bytes = await doc.save();
      setProgress('protectProgress', 100);
      downloadBytes(bytes, 'protected.pdf');
      showResult('protectResult', 'Notice Added!', 'A protection notice page has been prepended. Password recorded on page 1.');
      toast('Protected PDF saved!', 'success');
    } catch (err) {
      toast('Error: ' + err.message, 'error');
    } finally {
      btn.innerHTML = '<span>Add Protection Notice</span>';
      btn.disabled = false;
    }
  }
};

/* ─────────────────────────────────────────────
   10. UNLOCK PDF
   ───────────────────────────────────────────── */
TOOLS.unlock = {
  file: null,
  open() {
    this.file = null;
    openModal('🔓 Unlock PDF', `
      ${dropZoneHTML('unlockZone', '.pdf', false, 'Drop a password-protected PDF')}
      <div id="unlockInfo" class="info-box hidden"></div>
      <div class="info-box">
        ℹ️ This tool attempts to load the PDF with the owner password removed using pdf-lib. Only works on PDFs with permissions-level (owner) passwords, not user-level encryption.
      </div>
      <div class="form-group">
        <label>Password (if known)</label>
        <input class="form-input" id="unlockPwd" type="text" placeholder="Enter password (optional)" />
      </div>
      <div id="unlockResult" class="result-box"></div>
      <div class="progress-wrap hidden" id="unlockProgress"><div class="progress-bar"></div></div>
      <button class="btn btn-primary" id="unlockBtn" disabled>
        <span>Unlock PDF</span>
      </button>
    `);
    wireDragDrop('unlockZone', files => this.setFile(files[0]));
    document.getElementById('unlockBtn').addEventListener('click', () => this.process());
  },
  async setFile(file) {
    if (!file?.name.endsWith('.pdf')) return toast('Please select a PDF.', 'error');
    this.file = file;
    const info = document.getElementById('unlockInfo');
    info.textContent = `✅ "${file.name}" — ${formatSize(file.size)}`;
    info.classList.remove('hidden');
    document.getElementById('unlockBtn').disabled = false;
  },
  async process() {
    if (!this.file) return;
    const btn = document.getElementById('unlockBtn');
    btn.innerHTML = '<div class="spinner"></div><span>Unlocking…</span>';
    btn.disabled = true;
    document.getElementById('unlockProgress').classList.remove('hidden');
    try {
      const ab = await readAsArrayBuffer(this.file);
      setProgress('unlockProgress', 40);
      // pdf-lib ignoreEncryption flag attempts to bypass owner restrictions
      const doc = await PDFDocument.load(ab, { ignoreEncryption: true });
      setProgress('unlockProgress', 80);
      const bytes = await doc.save();
      setProgress('unlockProgress', 100);
      downloadBytes(bytes, 'unlocked.pdf');
      showResult('unlockResult', 'Unlock Attempted!', `File re-saved without restriction flags. If it was owner-locked, it should now open freely.`);
      toast('Unlocked PDF saved!', 'success');
    } catch (err) {
      toast('Could not unlock: ' + err.message + '. The file may use strong user-level encryption.', 'error', 5000);
    } finally {
      btn.innerHTML = '<span>Unlock PDF</span>';
      btn.disabled = false;
    }
  }
};

/* =============================================
   PWA SERVICE WORKER REGISTRATION
   ============================================= */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .then(() => console.log('PDF Suite: Service Worker registered'))
      .catch(err => console.log('SW registration failed:', err));
  });
}

/* =============================================
   SMOOTH SCROLL FOR NAV LINKS
   ============================================= */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    e.preventDefault();
    const target = document.querySelector(a.getAttribute('href'));
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});