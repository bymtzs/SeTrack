/**
 * Foto de perfil da conta local.
 *
 * A imagem nunca é enviada para lugar nenhum: ela é recortada em um quadrado,
 * reduzida para 256×256 e guardada como data URL junto da conta neste
 * dispositivo. O redimensionamento também mantém o armazenamento local pequeno.
 */

const AVATAR_SIZE = 256;
const MAX_FILE_BYTES = 8 * 1024 * 1024;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Não foi possível ler esta imagem.'));
    image.src = url;
  });
}

export async function fileToAvatar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Escolha um arquivo de imagem (JPG, PNG ou WebP).');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('A imagem é muito grande. Escolha um arquivo de até 8 MB.');
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error('Não foi possível ler esta imagem.');

    const canvas = document.createElement('canvas');
    canvas.width = AVATAR_SIZE;
    canvas.height = AVATAR_SIZE;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível processar esta imagem.');

    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE,
    );
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}
