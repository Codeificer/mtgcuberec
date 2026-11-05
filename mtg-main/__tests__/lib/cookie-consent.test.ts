import {
  defaultMtgConsent,
  mtgConsentConfig,
  readMtgConsent,
  saveMtgConsent,
} from '@/lib/cookie-consent';

class MemoryStorage implements Storage {
  private values = new Map<string, string>();

  get length() {
    return this.values.size;
  }

  clear() {
    this.values.clear();
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string) {
    this.values.delete(key);
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

describe('MTGCubeRec cookie consent', () => {
  it('keeps optional storage and scripts off before a decision', () => {
    expect(defaultMtgConsent).toMatchObject({
      essential: true,
      functional: false,
      analytics: false,
      marketing: false,
    });
    expect(mtgConsentConfig.technologies.find((item) => item.id === 'umami')).toMatchObject({
      category: 'analytics',
      kind: 'script',
    });
  });

  it('records a site-specific choice and removes denied local diagnostics', () => {
    const storage = new MemoryStorage();
    const sessionStorage = new MemoryStorage();
    const documentTarget = { cookie: '' };
    sessionStorage.setItem('cuberec_session_debug', 'remove');
    sessionStorage.setItem('audit_tok_public', 'keep');

    saveMtgConsent(
      { functional: false, analytics: false, marketing: false },
      {
        storage,
        sessionStorage,
        documentTarget,
        eventTarget: null,
        now: new Date('2026-10-26T12:00:00.000Z'),
        method: 'reject-all',
      }
    );

    expect(sessionStorage.getItem('cuberec_session_debug')).toBeNull();
    expect(sessionStorage.getItem('audit_tok_public')).toBe('keep');
    expect(
      readMtgConsent({
        storage,
        documentTarget,
        now: new Date('2026-10-26T12:01:00.000Z'),
      })
    ).toMatchObject({ hasDecision: true, reason: 'valid' });
  });
});
