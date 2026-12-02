import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from './ui';

const DialogContext = createContext(null);

/**
 * In-app replacements for window.confirm and window.prompt. Both return promises:
 * confirm() resolves true/false, prompt() resolves the entered text or null when cancelled.
 */
export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const open = useCallback(options => new Promise(resolve => {
    resolverRef.current?.(options.kind === 'prompt' ? null : false);
    resolverRef.current = resolve;
    setDialog(options);
  }), []);

  const close = useCallback(value => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setDialog(null);
  }, []);

  const value = useMemo(() => ({
    confirm: options => open({ kind: 'confirm', ...options }),
    prompt: options => open({ kind: 'prompt', ...options }),
  }), [open]);

  return <DialogContext.Provider value={value}>{children}{dialog && <DialogView dialog={dialog} onClose={close} />}</DialogContext.Provider>;
}

function DialogView({ dialog, onClose }) {
  const [text, setText] = useState(dialog.defaultValue || '');
  const [error, setError] = useState('');
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const prompt = dialog.kind === 'prompt';
  const minLength = dialog.minLength || 0;

  useEffect(() => {
    const previous = document.activeElement;
    const target = prompt ? inputRef.current : panelRef.current?.querySelector('[data-autofocus]');
    target?.focus();
    const onKey = event => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(prompt ? null : false); }
      if (event.key === 'Tab') {
        const items = [...(panelRef.current?.querySelectorAll('button, textarea, input') || [])].filter(item => !item.disabled);
        if (!items.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.(); };
  }, [onClose, prompt]);

  function submit(event) {
    event.preventDefault();
    if (!prompt) { onClose(true); return; }
    const value = text.trim();
    if (value.length < minLength) { setError(`Enter at least ${minLength} characters.`); return; }
    onClose(value);
  }

  const danger = dialog.tone === 'danger';
  return <div className="ps-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(prompt ? null : false); }}>
    <form ref={panelRef} className={`ps-dialog${danger ? ' is-danger' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="ps-dialog-title" aria-describedby={dialog.message ? 'ps-dialog-message' : undefined} onSubmit={submit}>
      <span className="ps-dialog-icon" aria-hidden="true">{danger ? '!' : prompt ? '✎' : '?'}</span>
      <h2 id="ps-dialog-title">{dialog.title}</h2>
      {dialog.message && <p id="ps-dialog-message">{dialog.message}</p>}
      {prompt && <div className="ps-dialog-field">
        <label htmlFor="ps-dialog-input">{dialog.label || 'Details'}</label>
        <textarea id="ps-dialog-input" ref={inputRef} rows={3} value={text} maxLength={dialog.maxLength || 500} placeholder={dialog.placeholder || ''} onChange={event => { setText(event.target.value); setError(''); }} aria-invalid={error ? 'true' : undefined} aria-describedby={error ? 'ps-dialog-error' : undefined} />
        {error && <small className="field-error" id="ps-dialog-error" role="alert">{error}</small>}
      </div>}
      <div className="ps-dialog-actions">
        <Button type="button" variant="secondary" onClick={() => onClose(prompt ? null : false)}>{dialog.cancelLabel || 'Cancel'}</Button>
        <Button type="submit" className={danger ? 'button-danger' : ''} data-autofocus>{dialog.confirmLabel || (prompt ? 'Submit' : 'Confirm')}</Button>
      </div>
    </form>
  </div>;
}

export function useDialog() {
  const context = useContext(DialogContext);
  if (!context) throw new Error('useDialog must be used within DialogProvider.');
  return context;
}
