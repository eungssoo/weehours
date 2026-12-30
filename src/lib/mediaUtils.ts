export async function compressImageToDataUrl(file: File, maxDim = 960): Promise<string> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("IMAGE_LOAD_FAILED"));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("CANVAS_UNAVAILABLE");

    ctx.drawImage(img, 0, 0, width, height);

    const qualities = [0.76, 0.62, 0.48, 0.36];
    for (const q of qualities) {
      const webp = canvas.toDataURL("image/webp", q);
      if (webp.startsWith("data:image/webp") && webp.length <= 165_000) {
        return webp;
      }
      const jpeg = canvas.toDataURL("image/jpeg", q);
      if (jpeg.length <= 165_000) {
        return jpeg;
      }
    }
    return canvas.toDataURL("image/jpeg", 0.3);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("READ_BLOB_FAILED"));
      }
    };
    reader.onerror = () => reject(new Error("READ_BLOB_FAILED"));
    reader.readAsDataURL(blob);
  });
}

export function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "";
}
