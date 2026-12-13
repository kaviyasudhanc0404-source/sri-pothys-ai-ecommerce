const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This image could not be opened. Please try a JPG or PNG photo."));
    image.src = src;
  });

/**
 * Downscales a photo in the browser (keeps EXIF orientation, which <img> applies)
 * and returns a JPEG data URL small enough for the AI Stylist request.
 */
export async function compressImage(file: File, maxSide = 1024, quality = 0.82): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not process this image.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const colorName = (red: number, green: number, blue: number) => {
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const lightness = (max + min) / 2;

  if (lightness < 40) return "black";
  if (lightness > 215 && delta < 25) return "white";
  if (delta < 22) return "grey";

  let hue = 0;
  if (max === red) hue = ((green - blue) / delta) % 6;
  else if (max === green) hue = (blue - red) / delta + 2;
  else hue = (red - green) / delta + 4;
  hue = (hue * 60 + 360) % 360;

  if (hue < 12 || hue >= 345) return lightness < 90 ? "maroon" : lightness > 170 ? "pink" : "red";
  if (hue < 40) return lightness < 110 ? "brown" : lightness > 180 ? "beige" : "orange";
  if (hue < 65) return lightness > 185 ? "beige" : "gold";
  if (hue < 165) return "green";
  if (hue < 255) return "blue";
  if (hue < 320) return "purple";
  return "pink";
};

/** Dominant colour names from the centre of the photo (the outfit area). Used as an offline fallback. */
export async function extractPalette(dataUrl: string): Promise<string[]> {
  const image = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  const size = 64;
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return [];

  const width = image.naturalWidth;
  const height = image.naturalHeight;
  context.drawImage(image, width * 0.2, height * 0.25, width * 0.6, height * 0.55, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);

  const counts = new Map<string, number>();
  for (let index = 0; index < data.length; index += 8) {
    const name = colorName(data[index], data[index + 1], data[index + 2]);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name);
}
