(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };

  var FORMATS = [
    { id: 'png',  label: 'PNG',  mime: 'image/png',     ext: 'png',  lossy: false },
    { id: 'jpg',  label: 'JPG',  mime: 'image/jpeg',    ext: 'jpg',  lossy: true  },
    { id: 'webp', label: 'WEBP', mime: 'image/webp',    ext: 'webp', lossy: true  },
    { id: 'avif', label: 'AVIF', mime: 'image/avif',    ext: 'avif', lossy: true  },
    { id: 'bmp',  label: 'BMP',  mime: 'image/bmp',     ext: 'bmp',  lossy: false },
    { id: 'ico',  label: 'ICO',  mime: 'image/x-icon',  ext: 'ico',  lossy: false },
    { id: 'svg',  label: 'SVG',  mime: 'image/svg+xml', ext: 'svg',  lossy: false },
    { id: 'jfif', label: 'JFIF', mime: 'image/jpeg',    ext: 'jfif', lossy: true  },
    { id: 'gif',  label: 'GIF',  mime: 'image/gif',     ext: 'gif',  lossy: false },
    { id: 'tiff', label: 'TIFF', mime: 'image/tiff',    ext: 'tiff', lossy: false },
    { id: 'psd',  label: 'PSD',  mime: 'image/vnd.adobe.photoshop', ext: 'psd', lossy: false },
    { id: 'eps',  label: 'EPS',  mime: 'application/postscript',    ext: 'eps', lossy: false }
  ];
  var NOTES = {
    png:  'PNG keeps every pixel and any transparency.',
    jpg:  'JPG has no transparency, so transparent areas become white. Lower quality gives a smaller file.',
    webp: 'WEBP is small and keeps transparency. Lower quality gives a smaller file.',
    avif: 'AVIF gives very small files and keeps transparency. Needs a recent browser.',
    bmp:  'BMP is large and uncompressed. Transparent areas become white.',
    ico:  'ICO makes a square icon. Your image is centred inside it.',
    svg:  'SVG output embeds your image inside an SVG file. It does not trace the image into vector shapes.',
    jfif: 'JFIF is a JPEG file with a .jfif extension. Transparent areas become white.',
    gif:  'GIF is limited to 256 colours and saves a still image. Colours may look flatter than the original.',
    tiff: 'TIFF is uncompressed, so files are large. Transparency is kept.',
    psd:  'PSD opens in Photoshop as a single flattened layer. Files are large.',
    eps:  'EPS embeds your image as a raster. Transparent areas become white.'
  };
  var MAX_FILES = 100;

  var fmt = 'png';
  var quality = 0.9;
  var icoSize = 64;
  var items = [];
  var rows = new Map();
  var uid = 0;
  var pumping = false;
  var preparing = false;
  var prepTimer;
  var preparing = false;
  var prepTimer;
  var supported = {};

  var els = {
    drop: $('#drop'), pick: $('#pick'), file: $('#file'), panel: $('#panel'),
    srcPill: $('#srcPill'), srcPop: $('#srcPop'), srcList: $('#srcList'), srcSearch: $('#srcSearch'), srcLabel: $('#srcLabel'),
    dstPill: $('#dstPill'), dstPop: $('#dstPop'), dstList: $('#dstList'), dstLabel: $('#dstLabel'),
    quality: $('#quality'), qualityVal: $('#qualityVal'), qualityWrap: $('#qualityWrap'),
    icoSize: $('#icoSize'), icoWrap: $('#icoWrap'), note: $('#fmtNote'),
    list: $('#list'), summary: $('#summary'), count: $('#count'),
    zip: $('#zip'), clear: $('#clear'), toast: $('#toast'), upload: $('#uploadArea'), addMore: $('#addMore'), loader: $('#loader')
  };

  /* ---------- small helpers ---------- */
  var toastTimer;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, 2600);
  }
  /* mixed-format notification */
  var mixNote = $('#mixNote'), mixShown = false, mixTimer;
  function hideMix() { mixNote.classList.remove('show'); clearTimeout(mixTimer); }
  function checkMix() {
    var diff = items.filter(function (i) { return effFmt(i) !== fmt; }).length;
    var mixed = diff > 0 && diff < items.length;
    if (mixed && !mixShown) {
      mixShown = true;
      mixNote.classList.add('show');
      clearTimeout(mixTimer);
      mixTimer = setTimeout(hideMix, 8000);
    } else if (!mixed) {
      mixShown = false;
      hideMix();
    }
  }
  $('#mixClose').addEventListener('click', hideMix);

  function fmtBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }
  function outName(name, ext) {
    var base = name.replace(/\.[^.]+$/, '') || 'image';
    return base + '.' + ext;
  }
  function inExt(file) {
    var m = /\.([a-z0-9]+)$/i.exec(file.name);
    if (m) return m[1].toUpperCase();
    return (file.type.split('/')[1] || 'IMG').toUpperCase();
  }
  function isImageFile(f) {
    return /^image\//.test(f.type) || /\.(png|jpe?g|jfif|webp|gif|bmp|svg|avif|ico|3fr|arw|cr2|cr3|crw|dcr|dng|eps|erf|fff|heic|mrw|nef|orf|pef|psd|raf|raw|rw2|tiff?|x3f)$/i.test(f.name);
  }
  function keyNow() { return [fmt, Math.round(quality * 100), icoSize].join('|'); }
  function effFmt(it) { return it.fmt || fmt; }
  function fmtById(id) { return FORMATS.filter(function (f) { return f.id === id; })[0]; }
  function itemKey(it) { return [effFmt(it), Math.round(quality * 100), icoSize].join('|'); }
  function setItemFormat(it, id) {
    closePops();
    it.fmt = id;
    if (itemKey(it) !== it.key && it.status !== 'busy') it.status = 'wait';
    update(it); summary(); pump(); checkMix();
  }
  function saveBlob(blob, name) {
    var u = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = u; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  function friendly(e, f) {
    var m = e && e.message;
    if (m === 'decode') return 'Could not read this file. It may be damaged or not an image.';
    if (m === 'unsupported') return 'Your browser cannot create ' + (f || fmt).toUpperCase() + ' files. Try PNG or WEBP.';
    if (m === 'toobig') return 'This image is too large for your browser. Try a smaller image.';
    if (m === 'svg') return 'This SVG file is not valid.';
    return 'Conversion failed. Try another format.';
  }

  /* ---------- image loading ---------- */
  function loadImage(blob) {
    return new Promise(function (resolve, reject) {
      var u = URL.createObjectURL(blob);
      var im = new Image();
      im._u = u;
      im.onload = function () { resolve(im); };
      im.onerror = function () { URL.revokeObjectURL(u); reject(new Error('decode')); };
      im.src = u;
    });
  }

  function prepareSvg(file) {
    return file.text().then(function (text) {
      var doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      var svg = doc.documentElement;
      if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error('svg');
      var num = function (v) { var m = /^\s*([0-9.]+)\s*(px)?\s*$/i.exec(v || ''); return m ? parseFloat(m[1]) : 0; };
      var w = num(svg.getAttribute('width')), h = num(svg.getAttribute('height'));
      var vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
      var hasVb = vb.length === 4 && vb[2] > 0 && vb[3] > 0;
      if ((!w || !h) && hasVb) {
        if (w && !h) h = w * vb[3] / vb[2];
        else if (h && !w) w = h * vb[2] / vb[3];
        else { w = vb[2]; h = vb[3]; }
      }
      if (!w || !h) { w = 512; h = 512; }
      var k = Math.max(1, 1024 / Math.max(w, h));
      if (!hasVb) svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      svg.setAttribute('width', Math.round(w * k));
      svg.setAttribute('height', Math.round(h * k));
      if (!svg.getAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      return new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });
    });
  }

  /* ---------- encoders ---------- */
  function toBlobP(canvas, mime, q) {
    return new Promise(function (resolve, reject) {
      try {
        canvas.toBlob(function (b) {
          if (!b) return reject(new Error('toobig'));
          if (b.type !== mime) return reject(new Error('unsupported'));
          resolve(b);
        }, mime, q);
      } catch (e) { reject(e); }
    });
  }

  function encodeBmp(canvas) {
    var w = canvas.width, h = canvas.height;
    var data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    var rowSize = Math.ceil(w * 3 / 4) * 4;
    var size = rowSize * h, total = 54 + size;
    var out = new Uint8Array(total), dv = new DataView(out.buffer);
    out[0] = 0x42; out[1] = 0x4d;
    dv.setUint32(2, total, true); dv.setUint32(10, 54, true);
    dv.setUint32(14, 40, true); dv.setInt32(18, w, true); dv.setInt32(22, h, true);
    dv.setUint16(26, 1, true); dv.setUint16(28, 24, true); dv.setUint32(34, size, true);
    dv.setInt32(38, 2835, true); dv.setInt32(42, 2835, true);
    var p = 54;
    for (var y = h - 1; y >= 0; y--) {
      var i = y * w * 4, q = p;
      for (var x = 0; x < w; x++) { out[q++] = data[i + 2]; out[q++] = data[i + 1]; out[q++] = data[i]; i += 4; }
      p += rowSize;
    }
    return new Blob([out], { type: 'image/bmp' });
  }

  function encodeIco(canvas) {
    return toBlobP(canvas, 'image/png').then(function (png) { return png.arrayBuffer(); }).then(function (ab) {
      var buf = new Uint8Array(ab), s = canvas.width;
      var out = new Uint8Array(22 + buf.length), dv = new DataView(out.buffer);
      dv.setUint16(0, 0, true); dv.setUint16(2, 1, true); dv.setUint16(4, 1, true);
      out[6] = s >= 256 ? 0 : s; out[7] = s >= 256 ? 0 : s;
      dv.setUint16(10, 1, true); dv.setUint16(12, 32, true);
      dv.setUint32(14, buf.length, true); dv.setUint32(18, 22, true);
      out.set(buf, 22);
      return new Blob([out], { type: 'image/x-icon' });
    });
  }

  function encodeSvg(canvas, w, h) {
    return toBlobP(canvas, 'image/png').then(function (png) {
      return new Promise(function (resolve, reject) {
        var r = new FileReader();
        r.onload = function () {
          var b64 = String(r.result).split(',')[1] || '';
          var svg = '<?xml version="1.0" encoding="UTF-8"?>\n' +
            '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">\n' +
            '<image width="' + w + '" height="' + h + '" xlink:href="data:image/png;base64,' + b64 + '"/>\n</svg>\n';
          resolve(new Blob([svg], { type: 'image/svg+xml' }));
        };
        r.onerror = function () { reject(new Error('toobig')); };
        r.readAsDataURL(png);
      });
    });
  }

  /* ---------- extra encoders: TIFF, GIF, PSD, EPS ---------- */
  function encodeTiff(canvas) {
    var w = canvas.width, h = canvas.height;
    var px = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    var dataOff = 142, out = new Uint8Array(dataOff + px.length), dv = new DataView(out.buffer);
    out[0] = 0x49; out[1] = 0x49; dv.setUint16(2, 42, true); dv.setUint32(4, 8, true);
    dv.setUint16(8, 10, true);
    var tags = [[256,4,1,w],[257,4,1,h],[258,3,4,134],[259,3,1,1],[262,3,1,2],[273,4,1,dataOff],[277,3,1,4],[278,4,1,h],[279,4,1,px.length],[338,3,1,2]];
    tags.forEach(function (t, i) {
      var o = 10 + i * 12;
      dv.setUint16(o, t[0], true); dv.setUint16(o + 2, t[1], true); dv.setUint32(o + 4, t[2], true);
      if (t[1] === 3) dv.setUint16(o + 8, t[3], true); else dv.setUint32(o + 8, t[3], true);
    });
    for (var i = 0; i < 4; i++) dv.setUint16(134 + i * 2, 8, true);
    out.set(px, dataOff);
    return new Blob([out], { type: 'image/tiff' });
  }

  function encodeGif(canvas) {
    var w = canvas.width, h = canvas.height;
    var px = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    var n = w * h, idx = new Uint8Array(n), hasT = false, i;
    for (i = 0; i < n; i++) if (px[i * 4 + 3] < 128) { hasT = true; break; }
    for (i = 0; i < n; i++) {
      var o = i * 4, v;
      if (px[o + 3] < 128) v = 0;
      else { v = ((px[o] >> 5) << 5) | ((px[o + 1] >> 5) << 2) | (px[o + 2] >> 6); if (hasT && v === 0) v = 1; }
      idx[i] = v;
    }
    var pal = new Uint8Array(768);
    for (var k = 0; k < 256; k++) {
      pal[k * 3] = Math.round(((k >> 5) & 7) * 255 / 7);
      pal[k * 3 + 1] = Math.round(((k >> 2) & 7) * 255 / 7);
      pal[k * 3 + 2] = Math.round((k & 3) * 255 / 3);
    }
    var lz = [], cur = 0, bits = 0, size = 9, next = 258, dict = new Map();
    function emit(c) { cur |= c << bits; bits += size; while (bits >= 8) { lz.push(cur & 255); cur >>= 8; bits -= 8; } }
    emit(256);
    var prefix = idx[0];
    for (i = 1; i < n; i++) {
      var kk = idx[i], key = (prefix << 8) | kk, hit = dict.get(key);
      if (hit !== undefined) prefix = hit;
      else {
        emit(prefix);
        if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
        else { emit(256); dict.clear(); next = 258; size = 9; }
        prefix = kk;
      }
    }
    emit(prefix); emit(257); if (bits > 0) lz.push(cur & 255);
    var hdr = new Uint8Array(13), hv = new DataView(hdr.buffer);
    hdr.set([71, 73, 70, 56, 57, 97]); hv.setUint16(6, w, true); hv.setUint16(8, h, true); hdr[10] = 0xF7;
    var gce = hasT ? [0x21, 0xF9, 4, 1, 0, 0, 0, 0] : [];
    var desc = new Uint8Array(10), dv2 = new DataView(desc.buffer);
    desc[0] = 0x2C; dv2.setUint16(5, w, true); dv2.setUint16(7, h, true);
    var blocks = [8];
    for (i = 0; i < lz.length; i += 255) {
      var len = Math.min(255, lz.length - i); blocks.push(len);
      for (var j = 0; j < len; j++) blocks.push(lz[i + j]);
    }
    blocks.push(0, 0x3B);
    return new Blob([hdr, pal, new Uint8Array(gce), desc, new Uint8Array(blocks)], { type: 'image/gif' });
  }

  function encodePsd(canvas) {
    var w = canvas.width, h = canvas.height;
    var px = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    var n = w * h, out = new Uint8Array(40 + n * 4), dv = new DataView(out.buffer);
    out.set([0x38, 0x42, 0x50, 0x53]); dv.setUint16(4, 1);
    dv.setUint16(12, 4); dv.setUint32(14, h); dv.setUint32(18, w); dv.setUint16(22, 8); dv.setUint16(24, 3);
    var p = 40;
    for (var c = 0; c < 4; c++) for (var i = 0; i < n; i++) out[p++] = px[i * 4 + c];
    return new Blob([out], { type: 'image/vnd.adobe.photoshop' });
  }

  function encodeEps(canvas) {
    var w = canvas.width, h = canvas.height;
    var px = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    var hex = '0123456789ABCDEF', out = new Uint8Array(h * (w * 6 + 1)), p = 0, i = 0;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++, i += 4) {
        for (var c = 0; c < 3; c++) { var v = px[i + c]; out[p++] = hex.charCodeAt(v >> 4); out[p++] = hex.charCodeAt(v & 15); }
      }
      out[p++] = 10;
    }
    var head = '%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 ' + w + ' ' + h + '\n%%EndComments\ngsave\n/s ' + (w * 3) + ' string def\n' +
      w + ' ' + h + ' 8 [' + w + ' 0 0 -' + h + ' 0 ' + h + ']\n{currentfile s readhexstring pop} false 3 colorimage\n';
    return new Blob([head, out, 'grestore\nshowpage\n%%EOF\n'], { type: 'application/postscript' });
  }

  /* ---------- convert one file ---------- */
  function convertOne(it, fmtId, q, ico) {
    var F = FORMATS.filter(function (x) { return x.id === fmtId; })[0];
    var file = it.file;
    var svgIn = /svg/i.test(file.type) || /\.svg$/i.test(file.name);

    if (F.id === 'svg' && svgIn) {
      return Promise.resolve({ blob: new Blob([file], { type: 'image/svg+xml' }), name: outName(file.name, 'svg'), w: 0, h: 0 });
    }

    var source = svgIn ? prepareSvg(file) : Promise.resolve(file);
    return source.then(loadImage).then(function (img) {
      var done = function (v) { URL.revokeObjectURL(img._u); return v; };
      var fail = function (e) { URL.revokeObjectURL(img._u); throw e; };
      try {
        var w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) throw new Error('decode');
        var cw = w, ch = h;
        if (F.id === 'ico') { cw = ch = Math.min(ico, 256); }
        var c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        var ctx = c.getContext('2d');
        if (!ctx) throw new Error('toobig');
        if (['jpg', 'jfif', 'bmp', 'eps'].indexOf(F.id) !== -1) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch); }
        if (F.id === 'ico') {
          var s = Math.min(cw / w, ch / h), dw = w * s, dh = h * s;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
        } else {
          ctx.drawImage(img, 0, 0);
        }
        var p;
        if (F.id === 'bmp') p = Promise.resolve(encodeBmp(c));
        else if (F.id === 'tiff') p = Promise.resolve(encodeTiff(c));
        else if (F.id === 'gif') p = Promise.resolve(encodeGif(c));
        else if (F.id === 'psd') p = Promise.resolve(encodePsd(c));
        else if (F.id === 'eps') p = Promise.resolve(encodeEps(c));
        else if (F.id === 'ico') p = encodeIco(c);
        else if (F.id === 'svg') p = encodeSvg(c, w, h);
        else p = toBlobP(c, F.mime, F.lossy ? q : undefined);
        return p.then(function (blob) {
          return done({ blob: blob, name: outName(file.name, F.ext), w: cw, h: ch });
        }, fail);
      } catch (e) { return fail(e); }
    });
  }

  /* ---------- queue ---------- */
  function pump() {
    if (pumping) return;
    pumping = true;
    var step = function () {
      var it = items.filter(function (i) { return i.key !== itemKey(i); })[0];
      if (!it) { pumping = false; return; }
      var k = itemKey(it), f = effFmt(it);
      it.status = 'busy'; update(it);
      convertOne(it, f, quality, icoSize).then(function (res) { return { res: res }; }, function (err) { return { err: err }; }).then(function (r) {
        if (items.indexOf(it) === -1) return step();
        if (k !== itemKey(it)) { it.status = 'wait'; update(it); return step(); }
        if (it.url) URL.revokeObjectURL(it.url);
        it.key = k;
        if (r.err) { it.status = 'error'; it.error = friendly(r.err, f); it.result = null; it.url = null; }
        else { it.status = 'done'; it.result = r.res; it.url = URL.createObjectURL(r.res.blob); it.error = ''; }
        update(it); summary();
        step();
      });
    };
    step();
  }

  function markStale() {
    var k = keyNow();
    items.forEach(function (it) { if (it.key !== itemKey(it) && it.status !== 'busy') { it.status = 'wait'; update(it); } });
    summary();
    pump();
  }

  /* ---------- list UI ---------- */
  function createRow(it) {
    var li = document.createElement('li'); li.className = 'row';
    var img = document.createElement('img'); img.className = 'thumb'; img.alt = ''; img.src = it.thumb;
    img.onerror = function () { img.style.visibility = 'hidden'; };
    var meta = document.createElement('div'); meta.className = 'meta';
    var name = document.createElement('div'); name.className = 'fname'; name.textContent = it.file.name; name.title = it.file.name;
    var sub = document.createElement('div'); sub.className = 'fsub';
    meta.appendChild(name); meta.appendChild(sub);
    var badge = document.createElement('span'); badge.className = 'badge';
    var dl = document.createElement('a'); dl.className = 'btn sm'; dl.textContent = 'Download'; dl.hidden = true;
    var x = document.createElement('button'); x.className = 'x'; x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Remove ' + it.file.name);
    x.addEventListener('click', function () { removeItem(it); });
    var wrap = document.createElement('div'); wrap.className = 'rowfmt';
    var pill = document.createElement('button'); pill.type = 'button'; pill.className = 'rpill';
    pill.title = 'Choose format for this image';
    pill.setAttribute('aria-haspopup', 'true'); pill.setAttribute('aria-expanded', 'false');
    var plab = document.createElement('span'); pill.appendChild(plab);
    pill.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>');
    var pop = document.createElement('div'); pop.className = 'pop src rp'; pop._pill = pill;
    var sb = document.createElement('div'); sb.className = 'search';
    sb.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>');
    var inp = document.createElement('input'); inp.type = 'text'; inp.placeholder = 'Search Format'; inp.autocomplete = 'off';
    sb.appendChild(inp);
    var pl = document.createElement('div'); pl.className = 'plist';
    pop.appendChild(sb); pop.appendChild(pl); wrap.appendChild(pill); wrap.appendChild(pop);

    function fillPop() {
      var src = detectFmt(it.file), q = inp.value.trim().toUpperCase(), cur = effFmt(it);
      while (pl.firstChild) pl.removeChild(pl.firstChild);
      var g = grid();
      targetsFor(src).filter(function (F) { return F.label.indexOf(q) !== -1; }).forEach(function (F) {
        g.appendChild(mkBtn(F.label, F.id === cur, !canMake(F, src), function () { setItemFormat(it, F.id); }, 'Your browser cannot create ' + F.label + ' files'));
      });
      if (!g.firstChild) {
        var em = document.createElement('div'); em.className = 'pempty'; em.textContent = 'No format found';
        pl.appendChild(em);
      } else pl.appendChild(g);
    }
    pill.addEventListener('click', function (e) {
      e.stopPropagation();
      var willOpen = !pop.classList.contains('open');
      closePops();
      if (willOpen) { inp.value = ''; fillPop(); pop.classList.add('open'); pill.setAttribute('aria-expanded', 'true'); }
    });
    inp.addEventListener('input', fillPop);
    pop.addEventListener('click', function (e) { e.stopPropagation(); });

    li.appendChild(img); li.appendChild(meta); li.appendChild(wrap); li.appendChild(badge); li.appendChild(dl); li.appendChild(x);
    els.list.appendChild(li);
    rows.set(it.id, { li: li, sub: sub, badge: badge, dl: dl, plab: plab });
  }

  function update(it) {
    var r = rows.get(it.id); if (!r) return;
    var label = { wait: 'Waiting', busy: 'Converting', done: 'Done', error: 'Failed' }[it.status];
    r.badge.className = 'badge ' + it.status;
    r.badge.textContent = label;
    var F = fmtById(effFmt(it));
    if (r.plab) r.plab.textContent = F.label;
    if (it.status === 'done') {
      r.sub.textContent = inExt(it.file) + ' ' + fmtBytes(it.file.size) + ' → ' + (it.result.name.split('.').pop().toUpperCase()) + ' ' + fmtBytes(it.result.blob.size) + (it.result.w ? ' · ' + it.result.w + '×' + it.result.h : '');
      r.dl.hidden = false; r.dl.href = it.url; r.dl.download = it.result.name;
    } else if (it.status === 'error') {
      r.sub.textContent = it.error; r.dl.hidden = true;
    } else {
      r.sub.textContent = inExt(it.file) + ' ' + fmtBytes(it.file.size) + (it.status === 'wait' ? ' → ' + F.label : '');
      r.dl.hidden = true;
    }
  }

  function summary() {
    var done = items.filter(function (i) { return i.status === 'done'; }).length;
    els.summary.hidden = items.length === 0 || preparing;
    els.list.hidden = preparing;
    els.loader.hidden = !preparing || items.length === 0;
    els.upload.hidden = items.length > 0;
    els.panel.hidden = items.length === 0;
    els.srcLabel.textContent = currentSrc();
    syncTargets();
    els.count.textContent = done + ' of ' + items.length + ' converted';
    els.zip.hidden = done < 2;
  }

  function removeItem(it) {
    var i = items.indexOf(it); if (i === -1) return;
    items.splice(i, 1);
    URL.revokeObjectURL(it.thumb); if (it.url) URL.revokeObjectURL(it.url);
    var r = rows.get(it.id); if (r) r.li.remove();
    rows.delete(it.id);
    summary();
    checkMix();
  }

  function clearAll() {
    items.forEach(function (it) { URL.revokeObjectURL(it.thumb); if (it.url) URL.revokeObjectURL(it.url); });
    items = []; rows.clear(); preparing = false; clearTimeout(prepTimer); srcOverride = null;
    while (els.list.firstChild) els.list.removeChild(els.list.firstChild);
    summary();
    checkMix();
  }

  function addFiles(fileList) {
    var all = Array.prototype.slice.call(fileList);
    var imgs = all.filter(isImageFile);
    var skipped = all.length - imgs.length;
    var room = MAX_FILES - items.length;
    if (imgs.length > room) { toast('Only ' + MAX_FILES + ' images at a time. Extra files were skipped.'); imgs = imgs.slice(0, Math.max(room, 0)); }
    else if (skipped) toast(skipped + (skipped === 1 ? ' file was' : ' files were') + ' skipped because it is not an image.');
    if (!imgs.length) return;
    if (!items.length) {
      preparing = true;
      clearTimeout(prepTimer);
      prepTimer = setTimeout(function () { preparing = false; summary(); }, 500);
    }
    srcOverride = null;
    imgs.forEach(function (f) {
      var it = { id: ++uid, file: f, thumb: URL.createObjectURL(f), status: 'wait', fmt: null, key: '', result: null, url: null, error: '' };
      items.push(it); createRow(it); update(it);
    });
    summary();
    pump();
  }

  /* ---------- zip (store, no compression) ---------- */
  var crcTable = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = crcTable[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  function makeZip(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0;
    var d = new Date();
    var dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return files.reduce(function (chain, f) {
      return chain.then(function () { return f.blob.arrayBuffer(); }).then(function (ab) {
        var data = new Uint8Array(ab), name = enc.encode(f.name), crc = crc32(data);
        var lh = new DataView(new ArrayBuffer(30));
        lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
        lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
        lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
        parts.push(lh.buffer, name, data);
        var ch = new DataView(new ArrayBuffer(46));
        ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
        ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
        ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
        ch.setUint32(42, offset, true);
        central.push(ch.buffer, name);
        offset += 30 + name.length + data.length;
      });
    }, Promise.resolve()).then(function () {
      var cdSize = 0; central.forEach(function (p) { cdSize += p.byteLength; });
      var end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
      end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
      return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
    });
  }

  var zipping = false;
  els.zip.addEventListener('click', function () {
    if (zipping) return;
    var seen = {}, files = [];
    items.filter(function (i) { return i.status === 'done'; }).forEach(function (i) {
      var n = i.result.name;
      if (seen[n]) { var dot = n.lastIndexOf('.'); n = n.slice(0, dot) + '-' + seen[n] + n.slice(dot); seen[i.result.name]++; }
      else seen[n] = 1;
      files.push({ name: n, blob: i.result.blob });
    });
    if (!files.length) return;
    zipping = true; els.zip.textContent = 'Preparing ZIP...';
    makeZip(files).then(function (zip) { saveBlob(zip, '2-click-convert.zip'); })
      .catch(function () { toast('Could not create the ZIP file.'); })
      .then(function () { zipping = false; els.zip.textContent = 'Download all (.zip)'; });
  });
  els.clear.addEventListener('click', clearAll);

  /* ---------- format + options ---------- */
  var INPUTS = ['3FR','ARW','AVIF','BMP','CR2','CR3','CRW','DCR','DNG','EPS','ERF','FFF','GIF','HEIC','ICO','JFIF','JPG','MRW','NEF','ORF','PEF','PNG','PSD','RAF','RAW','RW2','SVG','TIFF','WEBP','X3F'];
  var POPULAR = ['BMP','HEIC','JPG','PNG','RAW','TIFF'];
  var MIME_FMT = { 'image/jpeg':'JPG','image/png':'PNG','image/webp':'WEBP','image/gif':'GIF','image/bmp':'BMP','image/svg+xml':'SVG','image/avif':'AVIF','image/x-icon':'ICO','image/vnd.microsoft.icon':'ICO','image/heic':'HEIC','image/tiff':'TIFF','image/vnd.adobe.photoshop':'PSD' };
  var srcOverride = null;

  function detectFmt(f) {
    var t = (f.type || '').toLowerCase();
    if (MIME_FMT[t]) return MIME_FMT[t];
    var e = inExt(f);
    if (e === 'JPEG' || e === 'JPE') e = 'JPG';
    if (e === 'TIF') e = 'TIFF';
    return e;
  }
  function currentSrc() {
    if (srcOverride) return srcOverride;
    var s = {}; items.forEach(function (i) { s[detectFmt(i.file)] = 1; });
    var k = Object.keys(s);
    return k.length === 1 ? k[0] : (k.length ? 'MIXED' : '-');
  }
  function mkBtn(label, selected, disabled, onClick, title) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'fb'; b.textContent = label;
    b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(selected));
    if (disabled) { b.disabled = true; if (title) b.title = title; }
    b.addEventListener('click', onClick);
    return b;
  }
  function heading(t) { var h = document.createElement('h4'); h.textContent = t; return h; }
  function grid() { var g = document.createElement('div'); g.className = 'pgrid'; return g; }

  function renderSrc() {
    var cur = currentSrc(), q = els.srcSearch.value.trim().toUpperCase();
    els.srcLabel.textContent = cur;
    while (els.srcList.firstChild) els.srcList.removeChild(els.srcList.firstChild);
    var pick = function (n) { srcOverride = n; closePops(); els.srcLabel.textContent = n; syncTargets(); };
    if (!q) {
      var g1 = grid(); POPULAR.forEach(function (n) { g1.appendChild(mkBtn(n, n === cur, false, function () { pick(n); })); });
      els.srcList.appendChild(heading('Popular')); els.srcList.appendChild(g1);
    }
    var g2 = grid();
    INPUTS.filter(function (n) { return n.indexOf(q) !== -1; }).forEach(function (n) { g2.appendChild(mkBtn(n, n === cur, false, function () { pick(n); })); });
    els.srcList.appendChild(heading('All formats')); els.srcList.appendChild(g2);
  }

  /* formats a browser can actually open (decode) */
  var DECODABLE = ['JPG','JFIF','PNG','WEBP','GIF','BMP','SVG','AVIF','ICO'];

  function sameFmt(src, id) {
    var l = FORMATS.filter(function (f) { return f.id === id; })[0].label;
    return src === l || (src === 'JPG' && l === 'JFIF') || (src === 'JFIF' && l === 'JPG');
  }
  function isKnown(src) { return src !== 'MIXED' && src !== '-'; }

  /* which output formats are offered for a given source format */
  function targetsFor(src) {
    var all = FORMATS.slice().sort(function (a, b) { return a.label < b.label ? -1 : 1; });
    return all.filter(function (F) {
      if (!isKnown(src)) return true;
      /* a file the browser cannot open can never be re-saved in its own format */
      if (sameFmt(src, F.id) && DECODABLE.indexOf(src) === -1) return false;
      return true;
    });
  }
  /* same format as source is always allowed (re-encode), even if the encoder check failed */
  function canMake(F, src) { return supported[F.id] !== false || (isKnown(src) && sameFmt(src, F.id)); }

  function renderDst() {
    var src = currentSrc();
    while (els.dstList.firstChild) els.dstList.removeChild(els.dstList.firstChild);
    targetsFor(src).forEach(function (F) {
      els.dstList.appendChild(mkBtn(F.label, F.id === fmt, !canMake(F, src), function () { setFormat(F.id); }, 'Your browser cannot create ' + F.label + ' files'));
    });
    els.dstLabel.textContent = FORMATS.filter(function (f) { return f.id === fmt; })[0].label;
  }

  /* keep the right side valid for whatever is on the left */
  function syncTargets() {
    if (!items.length) return;
    var src = currentSrc();
    var list = targetsFor(src).filter(function (F) { return canMake(F, src); });
    if (list.length && !list.some(function (F) { return F.id === fmt; })) {
      var p = list.filter(function (F) { return F.id === 'png'; })[0] || list[0];
      setFormat(p.id);
      return;
    }
    renderDst();
    var warn = isKnown(src) && DECODABLE.indexOf(src) === -1
      ? ' Note: most browsers cannot open ' + src + ' files. If conversion fails, try another browser or convert the file to PNG/JPG first.'
      : '';
    els.note.textContent = NOTES[fmt] + warn;
  }

  function closePops() {
    els.srcPop.classList.remove('open'); els.dstPop.classList.remove('open');
    Array.prototype.forEach.call(document.querySelectorAll('.pop.rp.open'), function (p) {
      p.classList.remove('open'); if (p._pill) p._pill.setAttribute('aria-expanded', 'false');
    });
    els.srcPill.setAttribute('aria-expanded', 'false'); els.dstPill.setAttribute('aria-expanded', 'false');
  }
  function togglePop(pill, pop, before) {
    var willOpen = !pop.classList.contains('open');
    closePops();
    if (willOpen) { if (before) before(); pop.classList.add('open'); pill.setAttribute('aria-expanded', 'true'); }
  }
  els.srcPill.addEventListener('click', function (e) { e.stopPropagation(); els.srcSearch.value = ''; togglePop(els.srcPill, els.srcPop, renderSrc); });
  els.dstPill.addEventListener('click', function (e) { e.stopPropagation(); togglePop(els.dstPill, els.dstPop, renderDst); });
  els.srcSearch.addEventListener('input', renderSrc);
  els.srcPop.addEventListener('click', function (e) { e.stopPropagation(); });
  els.dstPop.addEventListener('click', function (e) { e.stopPropagation(); });
  document.addEventListener('click', closePops);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePops(); });
  function setFormat(id) {
    fmt = id;
    items.forEach(function (i) { i.fmt = null; update(i); });
    checkMix();
    closePops(); renderDst();
    var F = FORMATS.filter(function (f) { return f.id === id; })[0];
    els.qualityWrap.hidden = !F.lossy;
    els.icoWrap.hidden = id !== 'ico';
    els.note.textContent = NOTES[id];
    try { localStorage.setItem('2cc-format', id); } catch (e) {}
    markStale();
  }

  var qTimer;
  els.quality.addEventListener('input', function () {
    els.qualityVal.textContent = els.quality.value + '%';
    els.quality.style.setProperty('--p', ((els.quality.value - 10) / 90 * 100) + '%');
    clearTimeout(qTimer);
    qTimer = setTimeout(function () { quality = els.quality.value / 100; markStale(); }, 250);
  });
  els.icoSize.addEventListener('change', function () { icoSize = parseInt(els.icoSize.value, 10); markStale(); });

  /* ---------- input: button, drop, paste ---------- */
  els.pick.addEventListener('click', function () { els.file.click(); });
  els.addMore.addEventListener('click', function () { els.file.click(); });
  document.addEventListener('drop', function (e) {
    if (!els.upload.hidden) return;
    if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  });
  els.file.addEventListener('change', function () { if (els.file.files.length) addFiles(els.file.files); els.file.value = ''; });

  ['dragenter', 'dragover'].forEach(function (ev) {
    els.drop.addEventListener(ev, function (e) { e.preventDefault(); els.drop.classList.add('over'); });
  });
  els.drop.addEventListener('dragleave', function (e) { if (!els.drop.contains(e.relatedTarget)) els.drop.classList.remove('over'); });
  els.drop.addEventListener('drop', function (e) {
    e.preventDefault(); els.drop.classList.remove('over');
    if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  });
  ['dragover', 'drop'].forEach(function (ev) {
    window.addEventListener(ev, function (e) {
      if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') !== -1) e.preventDefault();
    });
  });
  document.addEventListener('paste', function (e) {
    var fs = e.clipboardData && e.clipboardData.files;
    if (fs && fs.length) { e.preventDefault(); addFiles(fs); }
  });

  /* ---------- start ---------- */
  function supports(mime) {
    return new Promise(function (resolve) {
      try {
        var c = document.createElement('canvas'); c.width = c.height = 1;
        c.toBlob(function (b) { resolve(!!b && b.type === mime); }, mime, 0.8);
      } catch (e) { resolve(false); }
    });
  }

  var saved = null;
  try { saved = localStorage.getItem('2cc-format'); } catch (e) {}
  if (saved && FORMATS.some(function (f) { return f.id === saved; })) fmt = saved;
  /* landing pages set <body data-to="png"> to preselect the output format */
  var hint = document.body.getAttribute('data-to');
  if (hint && FORMATS.some(function (f) { return f.id === hint; })) fmt = hint;

  renderDst();
  els.qualityWrap.hidden = !FORMATS.filter(function (f) { return f.id === fmt; })[0].lossy;
  els.icoWrap.hidden = fmt !== 'ico';
  els.note.textContent = NOTES[fmt];

  Promise.all(['jpg', 'webp', 'avif'].map(function (id) {
    var F = FORMATS.filter(function (f) { return f.id === id; })[0];
    return supports(F.mime).then(function (ok) { supported[id] = ok; });
  })).then(function () {
    if (supported[fmt] === false) fmt = 'png';
    renderDst();
    els.qualityWrap.hidden = !FORMATS.filter(function (f) { return f.id === fmt; })[0].lossy;
    els.icoWrap.hidden = fmt !== 'ico';
    els.note.textContent = NOTES[fmt];
  });
})();