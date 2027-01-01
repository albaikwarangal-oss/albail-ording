import { db } from './db';
// shrink the photo before upload so the menu stays fast
export async function uploadPhoto(file) {
  const img = await createImageBitmap(file), s = Math.min(1, 600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
  const name = `${Date.now()}.jpg`;
  const { error } = await db.storage.from('menu').upload(name, blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  return db.storage.from('menu').getPublicUrl(name).data.publicUrl;
}
