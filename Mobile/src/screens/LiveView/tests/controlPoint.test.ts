import { controlPoint } from '../logic/controlPoint';

describe('controlPoint', () => {
  const view = { width: 200, height: 200 };
  const video = { width: 100, height: 200 };

  it('maps a touch on the picture to fractions of the child’s screen', () => {
    expect(controlPoint(100, 100, view, video)).toEqual({ x: 0.5, y: 0.5 });
    expect(controlPoint(50, 0, view, video)).toEqual({ x: 0, y: 0 });
  });

  it('ignores the bars beside the picture, and a picture not yet there', () => {
    expect(controlPoint(10, 100, view, video)).toBeNull();
    expect(controlPoint(100, 100, view, { width: 0, height: 0 })).toBeNull();
  });
});
