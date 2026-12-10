/**
 * Reads a File from <input type="file"> into a base64 payload ready for Cloudflare D1 storage.
 * Automatically compresses large phone photos (JPEG/PNG/WebP) to <= 1400px JPEG so Android/iOS camera uploads always succeed fast!
 */
export async function prepareFileForUpload(file: File): Promise<{
  file_name: string;
  mime_type: string;
  data_base64: string;
  file_size_kb: number;
}> {
  const MAX_RAW_BYTES = 1.4 * 1024 * 1024; // ~1.4MB binary (~1.85MB base64, safely inside D1 row limits)

  // Auto-compress image files if larger than 450KB
  if (file.type.startsWith('image/') && file.type !== 'image/svg+xml' && file.size > 450 * 1024) {
    try {
      const compressed = await compressImageToBase64(file, 1400, 0.82);
      return {
        file_name: file.name.replace(/\.[^.]+$/, '.jpg'),
        mime_type: 'image/jpeg',
        data_base64: compressed.base64,
        file_size_kb: Math.max(1, Math.round(compressed.bytes / 1024)),
      };
    } catch {
      // Fallback to raw read below
    }
  }

  if (file.size > MAX_RAW_BYTES) {
    throw new Error(
      `Ukuran file ${(file.size / 1024 / 1024).toFixed(2)} MB melebihi batas unggah langsung 1,4 MB. Kompres file atau kirim tautan Google Drive untuk file video/ZIP besar.`
    );
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(file);
  });

  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return {
    file_name: file.name,
    mime_type: file.type || 'application/octet-stream',
    data_base64: base64,
    file_size_kb: Math.max(1, Math.round(file.size / 1024)),
  };
}

function compressImageToBase64(file: File, maxDim: number, quality: number): Promise<{ base64: string; bytes: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas unavailable'));
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      resolve({ base64, bytes: Math.round((base64.length * 3) / 4) });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal memuat gambar'));
    };
    img.src = url;
  });
}
