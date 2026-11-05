import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import ContactPage from '@/app/contact/page';

describe('ContactPage', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    jest.restoreAllMocks();
    global.fetch = originalFetch;
  });

  it('submits the labeled form and displays the success state', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    } as Response);
    global.fetch = fetchMock;
    const user = userEvent.setup();
    render(<ContactPage />);

    await user.type(screen.getByLabelText('Name'), 'Test User');
    await user.type(screen.getByLabelText('Email'), 'test@example.com');
    await user.type(screen.getByLabelText('Message'), 'A useful test message.');
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/contact',
      expect.objectContaining({ method: 'POST' })
    );
    expect(await screen.findByText('Message sent!')).toBeInTheDocument();
  });
});
