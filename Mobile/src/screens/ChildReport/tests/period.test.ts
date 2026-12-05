import { rangeOf } from '../logic/period';

describe('report periods', () => {
  it('end today and step back by their own length', () => {
    expect(rangeOf('day', '2026-12-05', 1)).toEqual({ from: '2026-12-04', to: '2026-12-04' });
    expect(rangeOf('week', '2026-12-05', 0)).toEqual({ from: '2026-11-29', to: '2026-12-05' });
    expect(rangeOf('month', '2026-12-05', 1)).toEqual({ from: '2026-10-07', to: '2026-11-05' });
  });
});
