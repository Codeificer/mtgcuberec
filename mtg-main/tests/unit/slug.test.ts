import { toSlug } from '@/lib/slug';

describe('toSlug', () => {
  it('preserves the established lowercase ASCII URL format', () => {
    expect(toSlug('  My Vintage Cube!  ')).toBe('my-vintage-cube');
    expect(toSlug('Already---Separated')).toBe('already-separated');
    expect(toSlug('***')).toBe('');
  });
});
