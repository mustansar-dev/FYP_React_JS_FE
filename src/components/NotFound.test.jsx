import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotFound from './NotFound';

jest.mock('./WorkspaceFrame', () => ({ __esModule: true, default: ({ children }) => <div>{children}</div> }));

describe('404 page', () => {
  it('shows the bad address and links back into the vendor area', () => {
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={['/vendor/bokings']}><NotFound role="vendor" /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'That page is off the pitch.' })).toBeInTheDocument();
    expect(screen.getByText('/vendor/bokings')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to overview' })).toHaveAttribute('href', '/vendor');
    expect(screen.getByRole('link', { name: 'Bookings' })).toHaveAttribute('href', '/vendor/bookings');
  });

  it('offers public pages to signed-out visitors', () => {
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={['/nowhere']}><NotFound /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Back to PlaySpot home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Explore venues' })).toHaveAttribute('href', '/venues');
  });
});
