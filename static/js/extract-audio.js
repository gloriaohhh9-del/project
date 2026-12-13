// Turns a video (or an oversized recording) into a small .wav in the browser,
// so only its sound is uploaded. Exposes window.AuraAudio.forUpload(file).
(function () {
  const MAX_UPLOAD_BYTES = 14.5 * 1024 * 1024; // the server takes 15 MB
  const MAX_SOURCE_BYTES = 500 * 1024 * 1024; // the whole file is read into memory
  const WAV_HEADER_BYTES = 44;
  // Best first. 22,050 Hz is the rate the analyzer works at anyway.
  const QUALITIES = [
    { rate: 22050, channels: 2 },
    { rate: 22050, channels: 1 },
    { rate: 16000, channels: 1 },
  ];

  const isVideo = (file) => /\.(mp4|mov|m4v|webm)$/i.test(file.name);

  const wavBytes = (seconds, q) => WAV_HEADER_BYTES + Math.ceil(seconds * q.rate) * q.channels * 2;

  async function decode(file, rate) {
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    // Decoding resamples to the context's rate.
    return new Offline(1, 1, rate).decodeAudioData(await file.arrayBuffer());
  }

  function encodeWav(buffer, channels) {
    const frames = buffer.length;
    const view = new DataView(new ArrayBuffer(WAV_HEADER_BYTES + frames * channels * 2));
    const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    text(0, "RIFF");
    view.setUint32(4, view.byteLength - 8, true);
    text(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, channels, true);
    view.setUint32(24, buffer.sampleRate, true);
    view.setUint32(28, buffer.sampleRate * channels * 2, true);
    view.setUint16(32, channels * 2, true);
    view.setUint16(34, 16, true);
    text(36, "data");
    view.setUint32(40, frames * channels * 2, true);

    const sources = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
    let at = WAV_HEADER_BYTES;
    for (let f = 0; f < frames; f++) {
      for (let c = 0; c < channels; c++) {
        let v = 0;
        if (channels === 1) {
          for (const source of sources) v += source[f];
          v /= sources.length;
        } else {
          v = sources[c][f];
        }
        view.setInt16(at, Math.max(-1, Math.min(1, v)) * 32767, true);
        at += 2;
      }
    }
    return new Blob([view], { type: "audio/wav" });
  }

  // The file to upload: the original when it's already small audio,
  // otherwise its sound as a .wav with the same name.
  async function forUpload(file) {
    if (!isVideo(file) && file.size <= MAX_UPLOAD_BYTES) return file;
    if (file.size > MAX_SOURCE_BYTES) {
      throw new Error("That file is too large. Please use one under 500 MB.");
    }

    let buffer;
    try {
      buffer = await decode(file, QUALITIES[0].rate);
    } catch (err) {
      throw new Error(isVideo(file)
        ? "Couldn't get any sound from that video. It may be silent or in a format this browser can't read. Try an MP4, or an MP3 of the song."
        : "Couldn't read that recording. Please try an MP3.");
    }
    const quality = QUALITIES.find((q) => q.channels <= buffer.numberOfChannels && wavBytes(buffer.duration, q) <= MAX_UPLOAD_BYTES);
    if (!quality) throw new Error("That's too long to analyze. Please use something under about 7 minutes.");
    if (quality.rate !== buffer.sampleRate) buffer = await decode(file, quality.rate);

    const name = file.name.replace(/\.[^.]+$/, "") + ".wav";
    return new File([encodeWav(buffer, quality.channels)], name, { type: "audio/wav" });
  }

  window.AuraAudio = { forUpload, isVideo };
})();
