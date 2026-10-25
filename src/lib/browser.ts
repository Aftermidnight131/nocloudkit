// Små browserhjælpere, der deles af værktøjerne.

/**
 * Sætter alle felter i `root` til værdien i HTML'en. Firefox genskaber formularværdier ved genindlæsning;
 * værktøjerne starter altid fra standardværdien (eller det gemte), aldrig fra det, browseren har genskabt.
 */
export function resetFields(root: ParentNode) {
  for (const el of root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea')) {
    if (el instanceof HTMLSelectElement) {
      for (const o of el.options) o.selected = o.defaultSelected;
      if (!el.multiple && el.selectedIndex === -1 && el.options.length) el.selectedIndex = 0;
    } else if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
      el.checked = el.defaultChecked;
    } else if (el.type === 'file') {
      el.value = '';
    } else {
      el.value = el.defaultValue;
    }
  }
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** `background`: lægger billedet oven på en farve, fx hvid for gennemsigtige koder (jsQR ignorerer alfa). */
export async function blobToImageData(blob: Blob, background?: string): Promise<ImageData> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Ingen 2d-kontekst');
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/** Tegner en SVG-fil på et hvidt canvas i den givne størrelse. */
export async function rasterizeSvg(svg: Blob, width: number, height = width): Promise<ImageData> {
  const canvas = await svgToCanvas(svg, width, height);
  return canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, width, height);
}

export async function svgToCanvas(svg: Blob, width: number, height: number, background = '#ffffff'): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(svg);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Ingen 2d-kontekst');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Kobler træk og slip på et filfelt (label.dropzone) og den tilhørende skjulte filvælger. */
export function attachDropzone(dropzone: HTMLElement, input: HTMLInputElement, onFile: (file: File | undefined) => void) {
  const stop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  dropzone.addEventListener('dragenter', (e) => {
    stop(e);
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragover', (e) => {
    stop(e);
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', (e) => {
    stop(e);
    if (!dropzone.contains(e.relatedTarget as Node | null)) dropzone.classList.remove('dragover');
  });
  dropzone.addEventListener('drop', (e) => {
    stop(e);
    dropzone.classList.remove('dragover');
    input.value = '';
    onFile(e.dataTransfer?.files[0]);
  });
  input.addEventListener('change', () => onFile(input.files?.[0]));
}
