export const CARD_FRAME_ASPECT = 63 / 88;

export function centeredCardCrop(width: number, height: number) {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  let cropHeight = safeHeight * 0.82;
  let cropWidth = cropHeight * CARD_FRAME_ASPECT;
  if (cropWidth > safeWidth * 0.88) {
    cropWidth = safeWidth * 0.88;
    cropHeight = cropWidth / CARD_FRAME_ASPECT;
  }
  return {
    x: Math.round((safeWidth - cropWidth) / 2),
    y: Math.round((safeHeight - cropHeight) / 2),
    width: Math.round(cropWidth),
    height: Math.round(cropHeight),
  };
}

export type CardFrameAnalysis = {
  signature: number[];
  difference: number;
  contrast: number;
  edgeEnergy: number;
  cardLike: boolean;
  steady: boolean;
};

export function analyzeCardFrame(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  previous: number[] | null,
): CardFrameAnalysis {
  const pixels = Math.max(1, width * height);
  const signature = new Array<number>(pixels);
  let sum = 0;
  for (let index = 0; index < pixels; index += 1) {
    const offset = index * 4;
    const gray = Math.round(rgba[offset] * 0.299 + rgba[offset + 1] * 0.587 + rgba[offset + 2] * 0.114);
    signature[index] = gray;
    sum += gray;
  }
  const mean = sum / pixels;
  let variance = 0;
  let edges = 0;
  let edgeSamples = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      variance += (signature[index] - mean) ** 2;
      if (x > 0) { edges += Math.abs(signature[index] - signature[index - 1]); edgeSamples += 1; }
      if (y > 0) { edges += Math.abs(signature[index] - signature[index - width]); edgeSamples += 1; }
    }
  }
  const contrast = Math.sqrt(variance / pixels);
  const edgeEnergy = edges / Math.max(1, edgeSamples);
  const difference = previous?.length === signature.length
    ? signature.reduce((total, value, index) => total + Math.abs(value - previous[index]), 0) / pixels
    : Number.POSITIVE_INFINITY;
  const cardLike = mean > 28 && mean < 238 && contrast > 22 && edgeEnergy > 7;
  return { signature, difference, contrast, edgeEnergy, cardLike, steady: cardLike && difference < 4.5 };
}
