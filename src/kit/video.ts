/**
 * Records a loop frame by frame into an MP4.
 * Each frame is drawn, encoded and dropped, so no frame is skipped on a slow machine and memory stays flat.
 */

// ---- MP4 file format. A file is nested boxes: 4 bytes of length, a 4 letter name, then the contents. ----

type Part = Uint8Array | number[]

const u16 = (n: number) => [(n >> 8) & 255, n & 255]
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0))
const zeros = (n: number) => new Array<number>(n).fill(0)

function box(name: string, ...parts: Part[]) {
  const size = parts.reduce((sum, p) => sum + p.length, 8)
  const out = new Uint8Array(size)
  out.set([...u32(size), ...ascii(name)])
  let at = 8
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

/** A box that starts with a version byte and three flag bytes. */
const fullBox = (name: string, flags: number, ...parts: Part[]) => box(name, u32(flags), ...parts)

/** "No rotation, no scaling" in the format's fixed point numbers. */
const IDENTITY = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32)

/** Codes for the colour space the encoder reports, so players show the same colours as the canvas. */
const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6 }
const TRANSFER: Record<string, number> = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }
const MATRIX: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 }

interface Sample {
  data: Uint8Array
  key: boolean
}

interface Track {
  w: number
  h: number
  fps: number
  samples: Sample[]
  /** The encoder's setup data, stored as the avcC box. */
  setup: Uint8Array
  colour: VideoColorSpaceInit
}

function movie({ w, h, fps, samples, setup, colour }: Track, firstByte: number) {
  const ticks = 1000
  const length = samples.length * ticks
  const scale = fps * ticks
  const keys = samples.flatMap((s, i) => (s.key ? [i + 1] : []))
  const picture = box(
    'avc1',
    zeros(6),
    u16(1),
    zeros(16),
    u16(w),
    u16(h),
    u32(0x480000),
    u32(0x480000),
    zeros(4),
    u16(1),
    zeros(32),
    u16(24),
    [255, 255],
    box('avcC', setup),
    box('colr', ascii('nclx'), u16(PRIMARIES[colour.primaries ?? ''] ?? 2), u16(TRANSFER[colour.transfer ?? ''] ?? 2), u16(MATRIX[colour.matrix ?? ''] ?? 2), [colour.fullRange ? 128 : 0]),
  )
  const table = box(
    'stbl',
    fullBox('stsd', 0, u32(1), picture),
    fullBox('stts', 0, u32(1), u32(samples.length), u32(ticks)),
    fullBox('stss', 0, u32(keys.length), keys.flatMap(u32)),
    fullBox('stsc', 0, u32(1), u32(1), u32(samples.length), u32(1)),
    fullBox('stsz', 0, u32(0), u32(samples.length), samples.flatMap((s) => u32(s.data.length))),
    fullBox('stco', 0, u32(1), u32(firstByte)),
  )
  const media = box(
    'mdia',
    fullBox('mdhd', 0, zeros(8), u32(scale), u32(length), u16(0x55c4), u16(0)),
    fullBox('hdlr', 0, zeros(4), ascii('vide'), zeros(12), [0]),
    box('minf', fullBox('vmhd', 1, zeros(8)), box('dinf', fullBox('dref', 0, u32(1), fullBox('url ', 1))), table),
  )
  return box(
    'moov',
    fullBox('mvhd', 0, zeros(8), u32(scale), u32(length), u32(0x10000), u16(0x100), zeros(10), IDENTITY, zeros(24), u32(2)),
    box('trak', fullBox('tkhd', 3, zeros(8), u32(1), zeros(4), u32(length), zeros(16), IDENTITY, u32(w * 0x10000), u32(h * 0x10000)), media),
  )
}

function mp4(track: Track) {
  const head = box('ftyp', ascii('isom'), u32(0x200), ascii('isomiso2avc1mp41'))
  // The index goes first so the video can start before it has fully downloaded. Its size does not depend on the offset inside it.
  const firstByte = head.length + movie(track, 0).length + 8
  const size = track.samples.reduce((sum, s) => sum + s.data.length, 8)
  const parts = [head, movie(track, firstByte), new Uint8Array([...u32(size), ...ascii('mdat')]), ...track.samples.map((s) => s.data)]
  return new Blob(parts as BlobPart[], { type: 'video/mp4' })
}

// ---- Recording ----

/** H.264 at level 4.0 (enough for 1080p at 30 frames a second), best compression first. */
const CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']
const FPS = 30

interface Recording {
  w: number
  h: number
  seconds: number
  /** Draw the loop at position `t`, 0 to 1. */
  draw: (g: CanvasRenderingContext2D, t: number) => void
  signal: AbortSignal
  onProgress: (share: number) => void
}

async function pickConfig(w: number, h: number): Promise<VideoEncoderConfig> {
  if (typeof VideoEncoder !== 'undefined') {
    for (const codec of CODECS) {
      const config: VideoEncoderConfig = { codec, width: w, height: h, framerate: FPS, bitrate: Math.min(24e6, w * h * FPS * 0.16), avc: { format: 'avc' } }
      if ((await VideoEncoder.isConfigSupported(config)).supported) return config
    }
  }
  throw new Error('This browser cannot save MP4 video. PNG and SVG still work.')
}

/** Resolves to null when cancelled. */
export async function recordLoop({ w, h, seconds, draw, signal, onProgress }: Recording): Promise<Blob | null> {
  const config = await pickConfig(w, h)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')!
  const samples: Sample[] = []
  let setup: Uint8Array | null = null
  let colour: VideoColorSpaceInit = {}
  let failure: Error | null = null
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      samples.push({ data, key: chunk.type === 'key' })
      const { description, colorSpace } = meta?.decoderConfig ?? {}
      if (description) setup = ArrayBuffer.isView(description) ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength).slice() : new Uint8Array(description).slice()
      if (colorSpace) colour = colorSpace
    },
    error: (e) => (failure = e),
  })
  encoder.configure(config)
  try {
    const frames = seconds * FPS
    for (let i = 0; i < frames; i++) {
      if (signal.aborted) return null
      if (failure) throw failure
      g.reset()
      draw(g, i / frames)
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) })
      encoder.encode(frame, { keyFrame: i % 60 === 0 })
      frame.close()
      onProgress((i + 1) / frames)
      // Let the page breathe between frames, and wait when the encoder falls behind.
      do await new Promise((r) => setTimeout(r))
      while (encoder.encodeQueueSize > 4)
    }
    await encoder.flush()
    if (failure) throw failure
    if (!setup) throw new Error('The video could not be encoded.')
    return mp4({ w, h, fps: FPS, samples, setup, colour })
  } finally {
    if (encoder.state !== 'closed') encoder.close()
  }
}
