import type { Category, Product, ShopSettings } from '../types.ts';

export function buildWhatsappEnquiryUrl(
  settings: ShopSettings,
  product?: Product,
  categoryName?: string
): string {
  const cleanNumber = (settings.whatsappNumber || '').replace(/[^0-9]/g, '');
  const base = cleanNumber ? `https://wa.me/${cleanNumber}` : 'https://wa.me/';
  if (!product) {
    const text = `Namaste ${settings.shopName}, I would like to enquire about your royal jewellery collections.`;
    return `${base}?text=${encodeURIComponent(text)}`;
  }

  const designUrl = `${window.location.origin}/?design=${encodeURIComponent(product.designCode)}`;
  const lines = [
    settings.whatsappGreeting || `Namaste ${settings.shopName}, I am interested in this jewellery design:`,
    ``,
    `Design Code: ${product.designCode}`,
    `Design Name: ${product.name}`,
    categoryName ? `Category: ${categoryName}` : '',
    `Purity / Carat: ${product.purity}`,
    `Weight: ${product.weight}`,
    `View Design: ${designUrl}`,
  ].filter(Boolean);

  return `${base}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildWhatsappShareUrl(
  settings: ShopSettings,
  product: Product,
  categoryName?: string
): string {
  const designUrl = `${window.location.origin}/?design=${encodeURIComponent(product.designCode)}`;
  const lines = [
    `Explore this exquisite design from ${settings.shopName}:`,
    ``,
    `${product.name} (${product.designCode})`,
    categoryName ? `Category: ${categoryName}` : '',
    `Purity: ${product.purity} | Weight: ${product.weight}`,
    `View Photo & Details: ${designUrl}`,
  ].filter(Boolean);

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export async function compressImageToDataUrl(file: File, maxDimension = 1400): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read the selected image.'));
      image.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is not supported in this browser.');
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportCatalogueCsv(products: Product[], categories: Category[]): void {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const headers = ['Design Code', 'Name', 'Category', 'Purity / Carat', 'Weight', 'Featured', 'Latest', 'Description'];
  const rows = products.map((p) => [
    p.designCode,
    p.name,
    categoryMap.get(p.categoryId) || p.categoryId,
    p.purity,
    p.weight,
    p.isFeatured ? 'Yes' : 'No',
    p.isLatest ? 'Yes' : 'No',
    p.description,
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(String(cell ?? ''))).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `jay-maa-vaishno-catalogue-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
