import { act, fireEvent, render, screen } from '@testing-library/react';
import { DialogProvider, useDialog } from './Dialog';

let api;
function Capture() { api = useDialog(); return null; }
const renderDialog = () => render(<DialogProvider><Capture /></DialogProvider>);

describe('in-app dialogs', () => {
  it('resolves confirm() with true or false', async () => {
    renderDialog();
    let answer;
    act(() => { api.confirm({ title: 'Cancel booking?', confirmLabel: 'Cancel booking' }).then(value => { answer = value; }); });
    expect(screen.getByRole('alertdialog', { name: 'Cancel booking?' })).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Cancel booking' })); });
    expect(answer).toBe(true);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    act(() => { api.confirm({ title: 'Delete venue?' }).then(value => { answer = value; }); });
    await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
    expect(answer).toBe(false);
  });

  it('prompt() enforces the minimum length and returns the trimmed text', async () => {
    renderDialog();
    let answer;
    act(() => { api.prompt({ title: 'Reject receipt?', label: 'Reason', minLength: 5, confirmLabel: 'Reject' }).then(value => { answer = value; }); });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'bad' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Reject' })); });
    expect(screen.getByRole('alert')).toHaveTextContent('at least 5 characters');
    expect(answer).toBeUndefined();
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: '  Amount does not match  ' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Reject' })); });
    expect(answer).toBe('Amount does not match');
  });

  it('prompt() resolves null when cancelled', async () => {
    renderDialog();
    let answer = 'unset';
    act(() => { api.prompt({ title: 'Reason?' }).then(value => { answer = value; }); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Cancel' })); });
    expect(answer).toBeNull();
  });
});
