export interface Size {
  width: number;
  height: number;
}

/**
 * Where a touch on the picture falls on the child's screen, as fractions of it. The picture keeps
 * its shape inside the view, so a touch on the black bars beside it is nowhere (null).
 */
export function controlPoint(x: number, y: number, view: Size, video: Size): { x: number; y: number } | null {
  if (!view.width || !view.height || !video.width || !video.height) return null;
  const scale = Math.min(view.width / video.width, view.height / video.height);
  const width = video.width * scale;
  const height = video.height * scale;
  const fx = (x - (view.width - width) / 2) / width;
  const fy = (y - (view.height - height) / 2) / height;
  return fx < 0 || fx > 1 || fy < 0 || fy > 1 ? null : { x: fx, y: fy };
}
