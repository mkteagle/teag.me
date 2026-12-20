import { maxImageLength } from "./link-pages/model";

export async function imageData(file: File, size: number) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15_000_000) {
    throw new Error("Choose a JPEG, PNG, or WebP image under 15 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Couldn't read this image.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.65, 0.48, 0.32]) {
      const data = canvas.toDataURL("image/webp", quality);
      if (data.length <= maxImageLength) return data;
    }
    throw new Error("This image is too large. Choose a smaller one.");
  } finally {
    bitmap.close();
  }
}
