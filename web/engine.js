(function (root) {
  'use strict';

  var CPU_HZ = 4194304;
  var FRAME_TICKS = Math.floor(CPU_HZ / 60);
  var EVENT_NEW_FRAME = 1;
  var EVENT_AUDIO_BUFFER_FULL = 2;
  var AUDIO_FRAMES = 1024;
  var COLOR_CURVE = 2;

  function Engine(module, rom) {
    if (!module || !rom) throw new Error('Engine requires a binjgb module and ROM bytes.');
    this.m = module;
    this.rom = new Uint8Array(rom);
    this.volume = 0.5;
    this.audio = null;
    this.sources = [];
    this.audioUnlocked = false;

    var size = (this.rom.length + 0x7fff) & ~0x7fff;
    this.romPtr = module._malloc(size);
    if (!this.romPtr) throw new Error('Unable to allocate ROM memory.');
    module.HEAPU8.fill(0, this.romPtr, this.romPtr + size);
    module.HEAPU8.set(this.rom, this.romPtr);

    this.e = module._emulator_new_simple(this.romPtr, size, 48000, AUDIO_FRAMES, COLOR_CURVE);
    if (!this.e) {
      module._free(this.romPtr);
      this.romPtr = 0;
      throw new Error('Invalid Game Boy ROM.');
    }

    this.pad = module._joypad_new();
    module._emulator_set_default_joypad_callback(this.e, this.pad);
    // Reuse the two transfer buffers. The WASM build has a fixed heap.
    this.stateFile = module._state_file_data_new(this.e);
    this.ramFile = module._ext_ram_file_data_new(this.e);
    this.framePtr = module._get_frame_buffer_ptr(this.e);
    this.frameSize = module._get_frame_buffer_size(this.e);
    this.audioPtr = module._get_audio_buffer_ptr(this.e);
    this.audioCapacity = module._get_audio_buffer_capacity(this.e);
    this.pixels = new Uint8ClampedArray(module.HEAPU8.buffer, this.framePtr, Math.min(160 * 144 * 4, this.frameSize));
    this._lastTicks = module._emulator_get_ticks_f64(this.e);
  }

  Engine.prototype.frame = function (keys, silent) {
    keys = keys || 0;
    var m = this.m;
    m._set_joyp_A(this.e, !!(keys & 1));
    m._set_joyp_B(this.e, !!(keys & 2));
    m._set_joyp_select(this.e, !!(keys & 4));
    m._set_joyp_start(this.e, !!(keys & 8));
    m._set_joyp_up(this.e, !!(keys & 16));
    m._set_joyp_down(this.e, !!(keys & 32));
    m._set_joyp_left(this.e, !!(keys & 64));
    m._set_joyp_right(this.e, !!(keys & 128));

    var target = this._lastTicks + FRAME_TICKS;
    var done = false;
    while (!done) {
      var event = m._emulator_run_until_f64(this.e, target);
      if (!silent && (event & EVENT_AUDIO_BUFFER_FULL)) this._playAudioBuffer();
      if (event & EVENT_NEW_FRAME) done = true;
      if (m._emulator_get_ticks_f64(this.e) >= target && !done) target += FRAME_TICKS;
    }
    this._lastTicks = m._emulator_get_ticks_f64(this.e);
    return this.pixels;
  };

  Engine.prototype._playAudioBuffer = function () {
    if (!this.audioUnlocked || !this.audio || this.audio.state !== 'running') return;
    var m = this.m;
    var channels = this.audio.createBuffer(2, AUDIO_FRAMES, 48000);
    var left = channels.getChannelData(0);
    var right = channels.getChannelData(1);
    var src = m.HEAPU8;
    var count = Math.min(AUDIO_FRAMES * 2, this.audioCapacity);
    for (var i = 0; i + 1 < count; i += 2) {
      left[i >> 1] = src[this.audioPtr + i] * this.volume / 255;
      right[i >> 1] = src[this.audioPtr + i + 1] * this.volume / 255;
    }
    var node = this.audio.createBufferSource();
    node.buffer = channels;
    node.connect(this.audio.destination);
    var self = this;
    node.onended = function () {
      var index = self.sources.indexOf(node);
      if (index >= 0) self.sources.splice(index, 1);
    };
    var now = this.audio.currentTime;
    if (!this.nextAudio || this.nextAudio < now || this.nextAudio > now + 0.18) this.nextAudio = now + 0.055;
    node.start(this.nextAudio);
    this.nextAudio += AUDIO_FRAMES / 48000;
    this.sources.push(node);
  };

  Engine.prototype.unlock = function () {
    if (this.audioUnlocked) {
      if (this.audio && this.audio.state === 'suspended') return this.audio.resume();
      return;
    }
    var Ctx = root.AudioContext || root.webkitAudioContext;
    if (!Ctx) return;
    this.audio = new Ctx({ sampleRate: 48000 });
    this.audioUnlocked = true;
    if (this.audio.state === 'suspended') return this.audio.resume();
  };

  Engine.prototype.mute = function () {
    for (var i = 0; i < this.sources.length; i++) {
      try { this.sources[i].stop(); } catch (e) { }
    }
    this.sources.length = 0;
    this.nextAudio = 0;
  };

  Engine.prototype.read = function (address) {
    return this.m._emulator_read_mem(this.e, address & 0xffff) & 255;
  };

  Engine.prototype.snapshot = function () {
    var m = this.m;
    var file = this.stateFile;
    var ptr = m._get_file_data_ptr(file);
    var size = m._get_file_data_size(file);
    m._emulator_write_state(this.e, file);
    var result = new Uint8Array(m.HEAPU8.subarray(ptr, ptr + size));
    return result;
  };

  Engine.prototype.restore = function (data) {
    var m = this.m;
    data = new Uint8Array(data);
    var file = this.stateFile;
    var ptr = m._get_file_data_ptr(file);
    var size = m._get_file_data_size(file);
    var ok = data.length === size;
    if (ok) {
      m.HEAPU8.set(data, ptr);
      ok = m._emulator_read_state(this.e, file) === 0;
      this._lastTicks = m._emulator_get_ticks_f64(this.e);
    }
    return ok;
  };

  Engine.prototype.sram = function () {
    var m = this.m;
    var file = this.ramFile;
    var ptr = m._get_file_data_ptr(file);
    var size = m._get_file_data_size(file);
    m._emulator_write_ext_ram(this.e, file);
    var result = new Uint8Array(m.HEAPU8.subarray(ptr, ptr + size));
    return result;
  };

  Engine.prototype.loadSram = function (data) {
    var m = this.m;
    data = new Uint8Array(data);
    var file = this.ramFile;
    var ptr = m._get_file_data_ptr(file);
    var size = m._get_file_data_size(file);
    var ok = data.length === size;
    if (ok) {
      m.HEAPU8.set(data, ptr);
      ok = m._emulator_read_ext_ram(this.e, file) === 0;
    }
    return ok;
  };

  Engine.prototype.dispose = function () {
    this.mute();
    if (this.audio) {
      if (this.audio.close) this.audio.close();
      this.audio = null;
    }
    if (this.pad) this.m._joypad_delete(this.pad);
    if (this.stateFile) this.m._file_data_delete(this.stateFile);
    if (this.ramFile) this.m._file_data_delete(this.ramFile);
    this.pad = this.stateFile = this.ramFile = 0;
    if (this.e) this.m._emulator_delete(this.e);
    if (this.romPtr) this.m._free(this.romPtr);
    this.e = 0;
    this.romPtr = 0;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  root.Engine = Engine;
}(typeof globalThis !== 'undefined' ? globalThis : this));
