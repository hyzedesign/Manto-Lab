interface CustomPatternState {
  image: HTMLImageElement;
  dataUrl: string;
  fileName: string;
}

let activeCustomPattern: CustomPatternState | null = null;
const listeners = new Set<() => void>();

export function subscribeCustomPatternLoaded(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notifyCustomPatternLoaded() {
  listeners.forEach((cb) => cb());
}

export function setCustomPatternImage(dataUrl: string, fileName = 'padronagem-externa'): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth < 2 || img.naturalHeight < 2) {
        reject(new Error('Imagem da padronagem inválida ou vazia.'));
        return;
      }
      activeCustomPattern = {
        image: img,
        dataUrl,
        fileName,
      };
      notifyCustomPatternLoaded();
      resolve();
    };
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem da padronagem.'));
    img.src = dataUrl;
  });
}

export function clearCustomPatternImage(): void {
  activeCustomPattern = null;
  notifyCustomPatternLoaded();
}

export function getCustomPatternImage(): HTMLImageElement | null {
  return activeCustomPattern?.image ?? null;
}

export function getCustomPatternMeta(): { dataUrl: string; fileName: string } | null {
  if (!activeCustomPattern) return null;
  return {
    dataUrl: activeCustomPattern.dataUrl,
    fileName: activeCustomPattern.fileName,
  };
}

export function hasCustomPatternImage(): boolean {
  return activeCustomPattern !== null;
}
