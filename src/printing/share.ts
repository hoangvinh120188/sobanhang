export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không tạo được ảnh'))), 'image/png'),
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Chia sẻ file qua bảng chia sẻ của máy (Zalo, lưu vào Tệp...); máy không hỗ trợ thì tải về.
 * Trả về 'shared' | 'downloaded' | 'cancelled'.
 */
export async function shareFile(blob: Blob, filename: string, title: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'cancelled';
    }
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}

export async function shareCanvas(canvas: HTMLCanvasElement, filename: string, title = 'Hóa đơn') {
  return shareFile(await canvasToBlob(canvas), filename, title);
}

/** In bằng hộp thoại in của hệ điều hành (máy in thường, AirPrint). */
export function printCanvas(canvas: HTMLCanvasElement) {
  const area = document.getElementById('print-area');
  if (!area) return;
  const img = new Image();
  img.onload = () => {
    area.replaceChildren(img);
    window.print();
  };
  img.src = canvas.toDataURL('image/png');
}
