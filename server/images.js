import sharp from 'sharp';

export async function sanitizeImage(data) {
  if (typeof data !== 'string') throw new Error('invalid_image');
  const match = /^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(data);
  if (!match) throw new Error('invalid_image');
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > 5 * 1024 * 1024) throw new Error('image_too_large');
  const image = sharp(bytes, { limitInputPixels: 25000000, failOn: 'warning' });
  const { format, pages, width, height } = await image.metadata();
  if (format !== match[1] || pages > 1 || width > 8192 || height > 8192) {
    throw new Error('invalid_image');
  }
  return image.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 90 }).toBuffer();
}
