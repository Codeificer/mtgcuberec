import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CookieConsentBanner, CookieSettingsButton } from '@/components/cookie-consent-banner';

describe('CookieConsentBanner', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = 'mtgcuberec_consent=; Max-Age=0; Path=/; SameSite=Lax';
  });

  it('saves a decision and can be reopened from the shared settings button', async () => {
    render(
      <>
        <CookieConsentBanner />
        <CookieSettingsButton />
      </>
    );

    expect(
      await screen.findByRole('heading', {
        name: 'You choose what this browser remembers',
      })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Manage choices' }));
    expect(screen.getByRole('checkbox', { name: /Functional storage/ })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Reject optional' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('heading', {
          name: 'You choose what this browser remembers',
        })
      ).not.toBeInTheDocument()
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cookie settings' }));
    expect(
      await screen.findByRole('heading', {
        name: 'You choose what this browser remembers',
      })
    ).toBeInTheDocument();
  });
});
