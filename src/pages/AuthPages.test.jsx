import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ForgotPasswordPage } from './AuthPages';

jest.mock('../components/WorkspaceFrame', () => ({ __esModule: true, default: ({ children }) => <div>{children}</div> }));
jest.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: null, ready: true }) }));
jest.mock('../services/apiClient', () => ({ apiRequest: jest.fn() }));
const { apiRequest } = require('../services/apiClient');

describe('forgot password', () => {
  it('emails a code, then sets the new password and returns to log in', async () => {
    apiRequest.mockResolvedValueOnce({ sent: true, expiresInMinutes: 15 }).mockResolvedValueOnce({ reset: true });
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={['/forgot-password']}><Routes><Route path="/forgot-password" element={<ForgotPasswordPage />} /><Route path="/login" element={<p>Login page</p>} /></Routes></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: 'player@example.com' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Email me a code' })); });
    expect(apiRequest).toHaveBeenCalledWith('/auth/password/forgot', expect.objectContaining({ method: 'POST', body: { email: 'player@example.com' } }));
    expect(screen.getByRole('status')).toHaveTextContent('6-digit code');

    fireEvent.change(screen.getByLabelText(/6-digit code/), { target: { value: '12a3456' } });
    expect(screen.getByLabelText(/6-digit code/)).toHaveValue('123456');
    fireEvent.change(screen.getByLabelText(/New password/), { target: { value: 'new-secure-pass' } });
    fireEvent.change(screen.getByLabelText(/Confirm new password/), { target: { value: 'different-pass' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Set new password' })); });
    expect(screen.getByRole('alert')).toHaveTextContent('do not match');

    fireEvent.change(screen.getByLabelText(/Confirm new password/), { target: { value: 'new-secure-pass' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Set new password' })); });
    expect(apiRequest).toHaveBeenLastCalledWith('/auth/password/reset', expect.objectContaining({ body: { email: 'player@example.com', code: '123456', password: 'new-secure-pass', confirmPassword: 'new-secure-pass' } }));
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });
});
