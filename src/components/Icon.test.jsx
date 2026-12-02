import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Icon, { FacilityLabel, SportLabel, addOnIcon, facilityIcon, sportIcon } from './Icon';
import WorkspaceFrame from './WorkspaceFrame';

jest.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: { name: 'Ahsan Malik', role: 'VENDOR' }, logout: jest.fn() }) }));
jest.mock('../realtime/RealtimeContext', () => ({ useRealtime: () => ({ summary: { chatConversations: 2, updates: 0 }, desktop: { supported: false }, enableDesktopNotifications: jest.fn() }) }));

describe('Icon', () => {
  it('is decorative by default and labelled when given a title', () => {
    const { container, rerender } = render(<Icon name="parking" />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    rerender(<Icon name="parking" title="Parking" />);
    expect(screen.getByRole('img', { name: 'Parking' })).toBeInTheDocument();
  });

  it('matches sports, facilities and add-ons to related icons', () => {
    expect(sportIcon({ code: 'cricket', name: 'Cricket' })).toBe('cricket');
    expect(facilityIcon('Parking')).toBe('parking');
    expect(facilityIcon('Washrooms')).toBe('washroom');
    expect(addOnIcon('Football')).toBe('football');
    expect(addOnIcon('Padel racket')).toBe('padel');
    render(<><SportLabel sport="Futsal" /><FacilityLabel name="Floodlights" /></>);
    expect(screen.getByText('Futsal')).toBeInTheDocument();
    expect(screen.getByText('Floodlights')).toBeInTheDocument();
  });

  it('shows an icon next to every sidebar option', () => {
    const { container } = render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><WorkspaceFrame role="vendor"><p>Body</p></WorkspaceFrame></MemoryRouter>);
    const links = container.querySelectorAll('.rail-nav .rail-link');
    expect(links.length).toBe(8);
    links.forEach(link => expect(link.querySelector('.rail-link-icon svg')).not.toBeNull());
    expect(screen.getAllByText('Analytics').length).toBeGreaterThan(0);
  });
});
