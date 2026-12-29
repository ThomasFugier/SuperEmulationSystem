(function (root) {
  'use strict';

  var AUDIO_CHUNK_FRAMES = 4096;
  var GBA_PLATFORM = 0;

  function Advance(module, rom) {
    if (!module || !rom) throw new Error('Advance requires an mGBA module and ROM bytes.');
    this.m = module;
    this.rom = new Uint8Array(rom);
    this.e = 1;
    this.volume = 1;
    this.audio = null;
    this.pending = [];

    module._mgbawasm_init();
    module._mgbawasm_set_log_level(0);
    var romPtr = module._malloc(this.rom.length);
    module.HEAPU8.set(this.rom, romPtr);
    var ok = module._mgbawasm_load(romPtr, this.rom.length, 0, 0, GBA_PLATFORM, 0, 1);
    module._free(romPtr);
    if (!ok) throw new Error('mGBA could not load the ROM.');

    this.scratch = module._malloc(AUDIO_CHUNK_FRAMES * 4);
    this.pixels = new Uint8ClampedArray(module.HEAPU8.buffer,
      module._mgbawasm_video_ptr(), 240 * 160 * 4);
    this.audioRate = module._mgbawasm_sample_rate() || 32768;
  }

  Advance.prototype.frame = function (keys, silent) {
    var m = this.m;
    m._mgbawasm_set_keys((keys&15)|((keys&48)<<2)|((keys&64)>>1)|
      ((keys&128)>>3)|((keys&256)<<1)|((keys&512)>>1));
    m._mgbawasm_run_frame();
    var ptr = this.scratch;
    if (this.pixels.buffer !== m.HEAPU8.buffer)
      this.pixels = new Uint8ClampedArray(m.HEAPU8.buffer, m._mgbawasm_video_ptr(), 240*160*4);
    for (;;) {
      var frames = m._mgbawasm_read_audio(ptr, AUDIO_CHUNK_FRAMES);
      if (frames <= 0) break;
      if (!silent && this.audio?.state === 'running') this._queueAudio(ptr, frames);
      if (frames < AUDIO_CHUNK_FRAMES) break;
    }
    return this.pixels;
  };

  Advance.prototype._queueAudio = function (ptr, frames) {
    var m = this.m;
    var sourceRate = m._mgbawasm_sample_rate() || this.audioRate;
    var samples = m.HEAP16.slice(ptr >> 1, (ptr >> 1) + frames * 2);
    var buffer = this.audio.createBuffer(2, frames, sourceRate);
    var left = buffer.getChannelData(0);
    var right = buffer.getChannelData(1);
    for (var i = 0; i < frames; i++) {
      left[i] = samples[i * 2] / 32768;
      right[i] = samples[i * 2 + 1] / 32768;
    }
    var src = this.audio.createBufferSource();
    var gain = this.audio.createGain();
    gain.gain.value = Math.max(0, Math.min(1, this.volume));
    src.buffer = buffer;
    src.connect(gain);
    gain.connect(this.audio.destination);
    var self = this;
    src.onended = function () {
      var index = self.pending.indexOf(src);
      if (index >= 0) self.pending.splice(index, 1);
    };
    const now = this.audio.currentTime;
    if(!this.next || this.next < now || this.next > now+.19) this.next = now+.06;
    src.start(this.next);
    this.next += frames/sourceRate;
    this.pending.push(src);
  };

  Advance.prototype.unlock = function () {
    var Ctx = root.AudioContext || root.webkitAudioContext;
    if (!Ctx) return false;
    if (!this.audio) this.audio = new Ctx();
    if (this.audio.state === 'suspended') this.audio.resume();
    return true;
  };

  Advance.prototype.mute = function () {
    for (var i = 0; i < this.pending.length; i++) {
      try { this.pending[i].stop(); } catch (e) { }
    }
    this.pending.length = 0;
    this.next = 0;
  };

  Advance.prototype.snapshot = function () {
    var m = this.m;
    var size = m._mgbawasm_state_size();
    var ptr = m._malloc(size);
    try {
      if (!size || !m._mgbawasm_state_save(ptr)) throw new Error('mGBA state save failed.');
      return m.HEAPU8.slice(ptr, ptr + size);
    } finally {
      if (ptr) m._free(ptr);
    }
  };

  Advance.prototype.restore = function (bytes) {
    var m = this.m;
    bytes = new Uint8Array(bytes);
    if (bytes.length !== m._mgbawasm_state_size()) return false;
    var ptr = m._malloc(bytes.length);
    try {
      m.HEAPU8.set(bytes, ptr);
      return !!m._mgbawasm_state_load(ptr);
    } finally {
      if (ptr) m._free(ptr);
    }
  };

  Advance.prototype.sram = function () {
    var m = this.m;
    var size = m._mgbawasm_sram_save();
    var ptr = m._mgbawasm_sram_ptr();
    if (!size || !ptr) return new Uint8Array(0);
    return m.HEAPU8.slice(ptr, ptr + size);
  };

  Advance.prototype.loadSram = function (bytes) {
    bytes = new Uint8Array(bytes);
    if (!bytes.length) return false;
    var m = this.m;
    var ptr = m._malloc(bytes.length);
    try {
      m.HEAPU8.set(bytes, ptr);
      return !!m._mgbawasm_sram_load(ptr, bytes.length);
    } finally {
      if (ptr) m._free(ptr);
    }
  };

  Advance.prototype.dispose = function () {
    this.mute();
    if (this.audio) {
      if (this.audio.close) this.audio.close();
      this.audio = null;
    }
    if (this.e) {this.m._free(this.scratch);this.m._mgbawasm_unload();}
    this.e = 0;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Advance;
  root.Advance = Advance;
}(typeof globalThis !== 'undefined' ? globalThis : this));
