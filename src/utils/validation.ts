import type { PhotoCategory, ValidationResult, ValidationRule } from '../types';
import {
  validatePhoto as validateOriginalPhoto
} from './imageValidationOriginal';

export { analyzeImage } from './imageValidationOriginal';

const MAX_ANALYSIS_SIZE = 480;
const MIN_BRIGHTNESS = 12;
const MAX_BRIGHTNESS = 245;
const MIN_CONTRAST = 3;

function loadPhoto(imageData: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      if (!image.naturalWidth || !image.naturalHeight) {
        reject(new Error('Ukuran foto tidak valid. Pilih ulang fotonya.'));
        return;
      }

      resolve(image);
    };

    image.onerror = () => {
      reject(new Error('Foto gagal dibuka. Pilih ulang fotonya.'));
    };

    image.src = imageData;
  });
}

async function validatePersonProduct(
  imageData: string
): Promise<ValidationResult> {
  const image = await loadPhoto(imageData);
  const scale = Math.min(
    1,
    MAX_ANALYSIS_SIZE / Math.max(image.naturalWidth, image.naturalHeight)
  );

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser gagal memproses foto.');
  }

  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixelCount = canvas.width * canvas.height;
  let total = 0;
  let totalSquared = 0;

  for (let i = 0; i < data.length; i += 4) {
    const brightness =
      0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

    total += brightness;
    totalSquared += brightness * brightness;
  }

  const brightness = total / pixelCount;
  const variance = Math.max(
    0,
    totalSquared / pixelCount - brightness * brightness
  );
  const contrast = (Math.sqrt(variance) / 128) * 100;

  const lightingPassed =
    brightness >= MIN_BRIGHTNESS && brightness <= MAX_BRIGHTNESS;
  const detailPassed = contrast >= MIN_CONTRAST;

  const rules: ValidationRule[] = [
    {
      id: 'photo-lighting',
      name: 'Pencahayaan Foto',
      description: 'Pencahayaan cukup untuk melihat isi foto.',
      passed: lightingPassed,
      score: lightingPassed ? 100 : 0,
      details: lightingPassed
        ? 'Pencahayaan cukup.'
        : 'Foto terlalu gelap atau terlalu terang. Coba ambil ulang dengan cahaya merata.'
    },
    {
      id: 'photo-detail',
      name: 'Detail Foto',
      description: 'Foto masih memiliki detail dasar yang terlihat.',
      passed: detailPassed,
      score: detailPassed ? 100 : 0,
      details: detailPassed
        ? 'Detail dasar terlihat. Pastikan orang dan barang terlihat sebelum mengirim.'
        : 'Foto tampak polos atau detailnya sangat samar. Pilih foto yang lebih jelas.'
    }
  ];

  return {
    overallScore: (rules[0].score + rules[1].score) / 2,
    passed: lightingPassed && detailPassed,
    rules,
    timestamp: new Date(),
    category: 'person-product'
  };
}

export async function validatePhoto(
  imageData: string,
  category: PhotoCategory
): Promise<ValidationResult> {
  if (category === 'person-product') {
    return validatePersonProduct(imageData);
  }

  return validateOriginalPhoto(imageData, category);
}