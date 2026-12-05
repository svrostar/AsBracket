/**
 * Compresses an uploaded image file on an offscreen canvas into a compact data URL
 * so team and tournament logos load fast and fit cleanly inside Firestore document limits.
 */
export async function compressLogoFile(file: File, maxDimension = 96): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (PNG, JPG, WebP, atau SVG).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file gambar maksimal 5MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width || maxDimension, img.height || maxDimension));
    const targetW = Math.max(24, Math.round((img.width || maxDimension) * scale));
    const targetH = Math.max(24, Math.round((img.height || maxDimension) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer WebP for compact alpha transparency, fallback to PNG/JPEG
    let dataUrl = canvas.toDataURL('image/webp', 0.82);
    if (!dataUrl.startsWith('data:image/webp') || dataUrl.length > 24000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    }
    if (dataUrl.length > 35000) {
      throw new Error('Gambar masih terlalu besar setelah kompresi. Gunakan gambar lain.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatScheduleLabel(isoDatetime?: string): string | null {
  if (!isoDatetime || !isoDatetime.trim()) return null;
  const parsed = new Date(isoDatetime);
  if (Number.isNaN(parsed.getTime())) {
    return isoDatetime.slice(0, 24);
  }
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .format(parsed)
      .replace(',', ' ·');
  } catch {
    return isoDatetime;
  }
}

export function getFormatDescription(format: string): string {
  switch (format) {
    case 'BO1':
      return 'Best of 1 (1x Main)';
    case 'BO2':
      return 'Best of 2 (2x Main)';
    case 'BO3':
      return 'Best of 3 (Maks. 3x Main)';
    case 'BO5':
      return 'Best of 5 (Maks. 5x Main)';
    case 'BO7':
      return 'Best of 7 (Maks. 7x Main)';
    default:
      return format;
  }
}
