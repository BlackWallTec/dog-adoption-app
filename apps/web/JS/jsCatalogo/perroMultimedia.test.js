import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import {
  ACCEPT,
  MAX_IMAGEN_BYTES,
  MAX_VIDEO_BYTES,
  clasificarArchivo,
  comprimirVideoWebCodecs,
  esVideo,
  nombreSeguro,
  prepararArchivoMultimedia,
  resumenGaleria,
  validarArchivoMultimedia,
} from "./perroMultimedia.js";

const archivo = (name, type = "", size = 1) => ({ name, type, size });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HU19C: clasificarArchivo", () => {
  test.each([
    ["luna.JPG", "image/jpeg"],
    ["luna.jpeg", "image/jpeg"],
    ["luna.png", "image/png"],
    ["luna.webp", "image/webp"],
  ])("acepta imágenes de entrada %s y las destina a WebP", (name, type) => {
    expect(clasificarArchivo(archivo(name, type))).toMatchObject({
      mime: "image/webp",
      tipo: "imagen",
    });
  });

  test("acepta MP4 y rechaza MOV, WebM, OGG y MIME contradictorios", () => {
    expect(clasificarArchivo(archivo("juego.mp4", "video/mp4"))).toMatchObject({
      mime: "video/mp4",
      tipo: "video",
    });
    expect(clasificarArchivo(archivo("clip.mov", "video/quicktime"))).toBeNull();
    expect(clasificarArchivo(archivo("clip.webm", "video/webm"))).toBeNull();
    expect(clasificarArchivo(archivo("clip.ogg", "video/ogg"))).toBeNull();
    expect(clasificarArchivo(archivo("luna.png", "image/jpeg"))).toBeNull();
    expect(clasificarArchivo(archivo("juego.mp4", "image/jpeg"))).toBeNull();
    expect(clasificarArchivo(archivo("sinextension"))).toBeNull();
    expect(clasificarArchivo(null)).toBeNull();
  });

  test("permite preparar videos mayores para compresión y publica solo formatos válidos en accept", () => {
    expect(validarArchivoMultimedia(archivo("ok.mp4", "video/mp4", MAX_VIDEO_BYTES))).toBeNull();
    expect(
      validarArchivoMultimedia(archivo("grande.mp4", "video/mp4", MAX_VIDEO_BYTES + 1)),
    ).toBeNull();
    expect(ACCEPT).toContain(".png");
    expect(ACCEPT).toContain(".webp");
    expect(ACCEPT).not.toContain(".mov");
    expect(ACCEPT).not.toContain(".webm");
  });
});

describe("prepararArchivoMultimedia", () => {
  test("genera un WebP real bajo 1 MiB y limita el lienzo a 1280 px", async () => {
    const calidades = [];
    let dimensionesPintadas;
    const contexto = {
      drawImage: (_imagen, _x, _y, ancho, alto) => {
        dimensionesPintadas = { ancho, alto };
      },
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => contexto),
      toBlob: (callback, mime, calidad) => {
        calidades.push(calidad);
        const size = calidad >= 0.75 ? MAX_IMAGEN_BYTES + 25_000 : 900_000;
        callback(new Blob([new Uint8Array(size)], { type: mime }));
      },
    };
    vi.stubGlobal("document", { createElement: vi.fn(() => canvas) });
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 2560, height: 1600, close: vi.fn() })),
    );

    const original = new File(["jpeg"], "Perro León.jpg", {
      type: "image/jpeg",
      lastModified: 123,
    });
    const preparado = await prepararArchivoMultimedia(original);

    expect(preparado).toBeInstanceOf(File);
    expect(preparado.name).toBe("Perro León.webp");
    expect(preparado.type).toBe("image/webp");
    expect(preparado.size).toBeLessThanOrEqual(MAX_IMAGEN_BYTES);
    expect(dimensionesPintadas.ancho).toBeLessThanOrEqual(1280);
    expect(dimensionesPintadas.alto).toBeLessThanOrEqual(1280);
    expect(calidades.slice(0, 3)).toEqual([0.8, 0.75, 0.7]);
  });

  test("rechaza conversión que no produzca WebP", async () => {
    const canvas = {
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: (callback) => callback(new Blob(["not-webp"], { type: "image/png" })),
    };
    vi.stubGlobal("document", { createElement: () => canvas });
    vi.stubGlobal("createImageBitmap", async () => ({ width: 10, height: 10, close: vi.fn() }));

    await expect(
      prepararArchivoMultimedia(new File(["image"], "foto.png", { type: "image/png" })),
    ).rejects.toThrow(/WebP/);
  });

  test("no permite imágenes no compatibles ni videos que excedan el peso", async () => {
    vi.stubGlobal("VideoEncoder", undefined);
    await expect(prepararArchivoMultimedia(archivo("foto.gif", "image/gif"))).rejects.toThrow(
      /Formato no compatible/,
    );
    await expect(
      prepararArchivoMultimedia(archivo("clip.mp4", "video/mp4", MAX_VIDEO_BYTES + 1)),
    ).rejects.toThrow(/12 MiB/);
  });

  test("comprime MP4 a H.264 con dimensiones pares y produce video sin pista de audio", async () => {
    const addVideoChunk = vi.fn();
    const addAudioChunk = vi.fn();
    const videoMetadata = { decoderConfig: { description: new Uint8Array([1, 2, 3]) } };
    let muxerOptions;
    let videoConfig;
    let fakeVideo;
    let outputBytes = 100;
    const emptyMp4 = new File(
      [new Uint8Array([0, 0, 0, 8, 102, 116, 121, 112, 0, 0, 0, 8, 109, 111, 111, 118])],
      "clip.mp4",
      { type: "video/mp4" },
    );

    class VideoEncoderMock {
      static async isConfigSupported(config) {
        return { supported: true, config };
      }

      constructor({ output }) {
        this.output = output;
        this.state = "configured";
      }

      configure(config) {
        videoConfig = config;
      }

      encode(frame) {
        this.output({ timestamp: frame.timestamp }, videoMetadata);
      }

      async flush() {}

      close() {
        this.state = "closed";
      }
    }

    class VideoFrameMock {
      constructor(_source, options) {
        this.timestamp = options.timestamp;
      }

      close() {}
    }

    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: vi.fn() }),
    };
    vi.stubGlobal("document", {
      createElement: (tag) => {
        if (tag === "canvas") return fakeCanvas;
        fakeVideo = {
          videoWidth: 1921,
          videoHeight: 1081,
          duration: 1,
          currentTime: 0,
          ended: false,
          listeners: new Map(),
          addEventListener(name, callback) {
            this.listeners.set(name, callback);
          },
          removeEventListener(name) {
            this.listeners.delete(name);
          },
          load() {
            if (this.src) this.listeners.get("loadedmetadata")?.();
          },
          removeAttribute() {
            this.src = "";
          },
          requestVideoFrameCallback(callback) {
            this.frameCallback = callback;
            return 1;
          },
          cancelVideoFrameCallback: vi.fn(),
          play() {
            this.currentTime = this.duration;
            this.ended = true;
            this.frameCallback(0, { mediaTime: this.duration });
            return Promise.resolve();
          },
          pause: vi.fn(),
        };
        return fakeVideo;
      },
    });
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:video"),
      revokeObjectURL: vi.fn(),
    });

    const progreso = [];
    const preparado = await comprimirVideoWebCodecs(emptyMp4, {
      VideoEncoderClass: VideoEncoderMock,
      VideoFrameClass: VideoFrameMock,
      createMuxer: (options) => {
        muxerOptions = options;
        return {
          target: { buffer: new ArrayBuffer(outputBytes) },
          muxer: { addVideoChunk, addAudioChunk, finalize: vi.fn() },
        };
      },
      onProgress: (texto) => progreso.push(texto),
    });

    expect(videoConfig).toMatchObject({
      codec: "avc1.42001f",
      width: 1280,
      height: 720,
      bitrate: 1_500_000,
      framerate: 30,
    });
    expect(videoConfig.width % 2).toBe(0);
    expect(videoConfig.height % 2).toBe(0);
    expect(muxerOptions.video).toMatchObject({
      codec: "avc",
      width: 1280,
      height: 720,
      frameRate: 30,
    });
    expect(muxerOptions.fastStart).toBe("in-memory");
    expect(muxerOptions.firstTimestampBehavior).toBe("offset");
    expect(muxerOptions.audio).toBeUndefined();
    expect(addVideoChunk).toHaveBeenCalledOnce();
    expect(addVideoChunk.mock.calls[0][1]).toBe(videoMetadata);
    expect(addAudioChunk).not.toHaveBeenCalled();
    expect(preparado).toBeInstanceOf(File);
    expect(preparado.type).toBe("video/mp4");
    expect(preparado.size).toBe(100);
    expect(progreso.at(-1)).toMatch(/100%/);
    expect(fakeVideo.pause).toHaveBeenCalled();

    outputBytes = MAX_VIDEO_BYTES + 1;
    await expect(
      comprimirVideoWebCodecs(emptyMp4, {
        VideoEncoderClass: VideoEncoderMock,
        VideoFrameClass: VideoFrameMock,
        createMuxer: (options) => {
          muxerOptions = options;
          return {
            target: { buffer: new ArrayBuffer(outputBytes) },
            muxer: { addVideoChunk, addAudioChunk, finalize: vi.fn() },
          };
        },
      }),
    ).rejects.toThrow(/demasiado largo o pesado.*12 MiB/i);
  });

  test("conserva la pista de audio y la muxea como AAC", async () => {
    const atom = (type, payload = new Uint8Array()) => {
      const bytes = new Uint8Array(8 + payload.length);
      new DataView(bytes.buffer).setUint32(0, bytes.length);
      bytes.set(
        [...type].map((character) => character.charCodeAt(0)),
        4,
      );
      bytes.set(payload, 8);
      return bytes;
    };
    const hdlr = atom("hdlr", new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 115, 111, 117, 110]));
    const audioMp4 = new File(
      [atom("ftyp"), atom("moov", atom("trak", atom("mdia", hdlr)))],
      "con-audio.mp4",
      { type: "video/mp4" },
    );
    const pistaAudio = { stop: vi.fn() };
    const addAudioChunk = vi.fn();
    const audioEncode = vi.fn();
    let muxerOptions;
    let fakeVideo;
    let audioLecturas = 0;

    class VideoEncoderMock {
      static async isConfigSupported(config) {
        return { supported: true, config };
      }

      constructor({ output }) {
        this.output = output;
        this.state = "configured";
      }

      configure() {}
      encode(frame) {
        this.output({ timestamp: frame.timestamp }, {});
      }
      async flush() {}
      close() {
        this.state = "closed";
      }
    }

    class AudioEncoderMock {
      static async isConfigSupported(config) {
        return { supported: true, config };
      }

      constructor({ output }) {
        this.output = output;
        this.state = "configured";
      }

      configure(config) {
        expect(config).toMatchObject({ codec: "mp4a.40.2", sampleRate: 48_000 });
      }
      encode(data) {
        audioEncode(data);
        this.output({ timestamp: data.timestamp }, {});
      }
      async flush() {}
      close() {
        this.state = "closed";
      }
    }

    class VideoFrameMock {
      constructor(_source, options) {
        this.timestamp = options.timestamp;
      }
      close() {}
    }

    class AudioContextMock {
      constructor({ sampleRate }) {
        this.sampleRate = sampleRate;
        this.destination = {};
      }
      createMediaElementSource() {
        return { connect: vi.fn() };
      }
      createMediaStreamDestination() {
        return { stream: { getAudioTracks: () => [pistaAudio] } };
      }
      createGain() {
        return { gain: {}, connect: vi.fn() };
      }
      async resume() {}
      async close() {}
    }

    class TrackProcessorMock {
      constructor() {
        this.readable = {
          getReader: () => ({
            read: async () => {
              audioLecturas += 1;
              if (audioLecturas > 1) return { done: true };
              return {
                done: false,
                value: { timestamp: 100_000, close: vi.fn() },
              };
            },
            cancel: vi.fn(),
          }),
        };
      }
    }

    vi.stubGlobal("document", {
      createElement: (tag) => {
        if (tag === "canvas") {
          return { getContext: () => ({ drawImage: vi.fn() }) };
        }
        fakeVideo = {
          videoWidth: 1920,
          videoHeight: 1080,
          duration: 1,
          currentTime: 0,
          ended: false,
          listeners: new Map(),
          addEventListener(name, callback) {
            this.listeners.set(name, callback);
          },
          removeEventListener(name) {
            this.listeners.delete(name);
          },
          load() {
            if (this.src) this.listeners.get("loadedmetadata")?.();
          },
          removeAttribute() {
            this.src = "";
          },
          requestVideoFrameCallback(callback) {
            this.frameCallback = callback;
            return 1;
          },
          play() {
            this.currentTime = this.duration;
            this.ended = true;
            this.frameCallback(0, { mediaTime: this.duration });
            return Promise.resolve();
          },
          pause: vi.fn(),
        };
        return fakeVideo;
      },
    });
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:audio-video"),
      revokeObjectURL: vi.fn(),
    });

    const preparado = await comprimirVideoWebCodecs(audioMp4, {
      VideoEncoderClass: VideoEncoderMock,
      AudioEncoderClass: AudioEncoderMock,
      VideoFrameClass: VideoFrameMock,
      TrackProcessorClass: TrackProcessorMock,
      AudioContextClass: AudioContextMock,
      createMuxer: (options) => {
        muxerOptions = options;
        return {
          target: { buffer: new Uint8Array(100).buffer },
          muxer: { addVideoChunk: vi.fn(), addAudioChunk, finalize: vi.fn() },
        };
      },
    });

    expect(muxerOptions.audio).toMatchObject({
      codec: "aac",
      numberOfChannels: 2,
      sampleRate: 48_000,
    });
    expect(audioEncode).toHaveBeenCalledOnce();
    expect(addAudioChunk).toHaveBeenCalledOnce();
    expect(addAudioChunk.mock.calls[0][2]).toBe(0);
    expect(pistaAudio.stop).toHaveBeenCalled();
    expect(preparado.size).toBe(100);
    expect(fakeVideo.pause).toHaveBeenCalled();
  });

  test("usa el MP4 original solo si no hay WebCodecs y respeta el límite final", async () => {
    const pequeno = new File(["video"], "pequeno.mp4", { type: "video/mp4" });
    await expect(comprimirVideoWebCodecs(pequeno, { VideoEncoderClass: undefined })).resolves.toBe(
      pequeno,
    );

    const grande = new File([new Uint8Array(MAX_VIDEO_BYTES + 1)], "grande.mp4", {
      type: "video/mp4",
    });
    await expect(comprimirVideoWebCodecs(grande, { VideoEncoderClass: undefined })).rejects.toThrow(
      /no puede comprimir.*12 MiB/i,
    );
  });
});

describe("HU19C: nombreSeguro", () => {
  test("quita acentos, espacios y símbolos pero conserva la extensión", () => {
    expect(nombreSeguro("Perro León (1).webp")).toBe("Perro_Leon_1_.webp");
    expect(nombreSeguro("foto con espacios.mp4")).toBe("foto_con_espacios.mp4");
    expect(nombreSeguro("ya-esta_bien.v2.mp4")).toBe("ya-esta_bien.v2.mp4");
  });

  test("nunca devuelve un nombre vacío", () => {
    expect(nombreSeguro("")).toBe("archivo");
    expect(nombreSeguro(null)).toBe("archivo");
    expect(nombreSeguro("🐶")).toBe("_");
  });
});

describe("HU19C: esVideo", () => {
  test("usa el tipo de la BD y conserva compatibilidad visual con URLs anteriores", () => {
    expect(esVideo({ tipo: "video", url: "https://x/a.jpg" })).toBe(true);
    expect(esVideo({ tipo: "imagen ", url: "https://x/a.mp4" })).toBe(false);
    expect(esVideo({ url: "https://x/a.MOV?token=1" })).toBe(true);
    expect(esVideo({ url: "https://x/a.webm" })).toBe(true);
    expect(esVideo({ url: "https://x/a.jpg" })).toBe(false);
    expect(esVideo(null)).toBe(false);
  });
});

describe("HU19C: resumenGaleria", () => {
  test("cuenta lo que quedará tras guardar", () => {
    expect(resumenGaleria({ existentes: 3 })).toBe("3 archivos");
    expect(resumenGaleria({ existentes: 1 })).toBe("1 archivo");
    expect(resumenGaleria({ existentes: 3, nuevos: 1 })).toBe("4 archivos · 1 nuevo");
    expect(resumenGaleria({ existentes: 3, quitadas: 2, nuevos: 2 })).toBe(
      "3 archivos · 2 nuevos · 2 por quitar",
    );
  });

  test("sin archivos dice que no hay fotos ni videos", () => {
    expect(resumenGaleria()).toBe("Sin fotos ni videos");
    expect(resumenGaleria({ existentes: 2, quitadas: 2 })).toBe(
      "Sin fotos ni videos · 2 por quitar",
    );
  });

  test("nunca da un total negativo", () => {
    expect(resumenGaleria({ existentes: 1, quitadas: 5 })).toBe(
      "Sin fotos ni videos · 5 por quitar",
    );
  });
});
