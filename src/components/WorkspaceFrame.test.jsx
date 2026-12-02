import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WorkspaceFrame from './WorkspaceFrame';

jest.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'Ahsan Malik', role: 'VENDOR' }, logout: jest.fn() }) }));
jest.mock('../realtime/RealtimeContext', () => ({
  useRealtime: () => ({ summary: { updates: 3, chatMessages: 7, chatConversations: 2 }, desktop: { supported: false }, enableDesktopNotifications: jest.fn() }),
}));

const renderAt = path => render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={[path]}><WorkspaceFrame role="vendor"><p>content</p></WorkspaceFrame></MemoryRouter>);

describe('vendor sidebar', () => {
  it('keeps add-ons, bank details, reviews and the common leaderboard out of the sidebar', () => {
    renderAt('/vendor');
    const nav = screen.getByRole('navigation', { name: 'vendor navigation' });
    expect(within(nav).getByRole('link', { name: 'Venue' })).toHaveAttribute('href', '/vendor/venues');
    ['Add-ons', 'Bank transfer details', 'Venue reviews', 'Common leaderboard', 'Venue details'].forEach(label => {
      expect(within(nav).queryByRole('link', { name: new RegExp(label) })).not.toBeInTheDocument();
    });
  });

  it('shows unread badges for chats and updates', () => {
    renderAt('/vendor');
    const nav = screen.getByRole('navigation', { name: 'vendor navigation' });
    expect(within(nav).getByLabelText('2 unread chats')).toHaveTextContent('2');
    expect(within(nav).getByLabelText('3 unread updates')).toHaveTextContent('3');
  });

  it('highlights Venue while on a page opened from its cards', () => {
    renderAt('/vendor/add-ons');
    const nav = screen.getByRole('navigation', { name: 'vendor navigation' });
    expect(within(nav).getByRole('link', { name: 'Venue' })).toHaveClass('active');
  });
});
