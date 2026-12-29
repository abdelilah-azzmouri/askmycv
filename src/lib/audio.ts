const RATE = 16_000;

/** Decodes a browser recording to 16 kHz mono samples. */
async function toSamples(recording: Blob): Promise<Float32Array> {
  const context = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(await recording.arrayBuffer());
  } finally {
    void context.close();
  }

  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * RATE)), RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  return (await offline.startRendering()).getChannelData(0);
}

/** 16 kHz mono WAV, or null when there is no sound at all in the recording. */
export async function toWav(recording: Blob): Promise<Blob | null> {
  const samples = await toSamples(recording);
  return isSilent(samples) ? null : encodeWav(samples);
}

/** Mono MP3 at 48 kbps: 3 minutes is about 1.1 MB, under the 4.5 MB request limit of Vercel. */
export async function toMp3(recording: Blob): Promise<Blob | null> {
  const samples = await toSamples(recording);
  if (isSilent(samples)) return null;

  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const encoder = new Mp3Encoder(1, RATE, 48);
  const pcm = toInt16(samples);
  const parts: BlobPart[] = [];
  const BLOCK = 1152;
  for (let i = 0; i < pcm.length; i += BLOCK) {
    parts.push(new Uint8Array(encoder.encodeBuffer(pcm.subarray(i, i + BLOCK))));
    // Let the page breathe every 10 seconds of audio, so that a slow phone does not freeze.
    if ((i / BLOCK) % 140 === 139) await new Promise((resolve) => setTimeout(resolve));
  }
  parts.push(new Uint8Array(encoder.flush()));
  return new Blob(parts, { type: "audio/mp3" });
}

function toInt16(samples: Float32Array) {
  return Int16Array.from(samples, (s) => Math.max(-1, Math.min(1, s)) * 0x7fff);
}

const isSilent = (samples: Float32Array) => loudestMoment(samples) < 0.004;

/** Loudest 50 ms window (RMS), from 0 to 1. */
function loudestMoment(samples: Float32Array) {
  const size = RATE / 20;
  let max = 0;
  for (let start = 0; start < samples.length; start += size) {
    let sum = 0;
    const end = Math.min(start + size, samples.length);
    for (let i = start; i < end; i++) sum += samples[i] * samples[i];
    max = Math.max(max, Math.sqrt(sum / size));
  }
  return max;
}

function encodeWav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([view], { type: "audio/wav" });
}
