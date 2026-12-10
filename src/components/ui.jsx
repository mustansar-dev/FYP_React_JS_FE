import { Link } from 'react-router-dom';
import MuiButton from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';

export function Container({ as: Tag = 'div', className = '', ...props }) {
  return <Tag className={`container ${className}`.trim()} {...props} />;
}

export function Card({ as: Tag = 'div', className = '', ...props }) {
  return <Paper component={Tag} elevation={0} variant="outlined" className={`card ${className}`.trim()} sx={{
    borderRadius: 'var(--radius-card, 14px)',
    borderColor: 'var(--ps-border, #dfe7e1)',
    color: 'var(--ps-text, #14251c)',
    backgroundColor: 'var(--ps-surface, #fff)',
  }} {...props} />;
}

export function Button({ as: Tag = 'button', variant = 'primary', className = '', children, ...props }) {
  const classes = `button button-${variant} ${className}`.trim();
  const component = Tag === Link ? Link : Tag;
  const muiVariant = variant === 'quiet' ? 'text' : variant === 'secondary' ? 'outlined' : 'contained';
  const danger = variant === 'danger' || className.split(/\s+/).includes('button-danger');
  return <MuiButton
    component={component}
    variant={muiVariant}
    color={danger ? 'error' : 'primary'}
    disableElevation
    className={classes}
    sx={{
      '&&': {
        minHeight: 42,
        borderRadius: '10px',
        paddingInline: '16px',
        fontWeight: 700,
        fontSize: '0.875rem',
        lineHeight: 1.35,
        textTransform: 'none',
        transition: 'transform 120ms ease, background-color 120ms ease, border-color 120ms ease',
        ...(variant === 'primary' ? { backgroundColor: 'var(--ps-accent, #1a8f57)', color: 'var(--ps-on-accent, #fff)' } : {}),
        ...(variant === 'secondary' ? { borderColor: 'var(--ps-border-strong, #c8d5cc)', color: 'var(--ps-accent-text, #126b40)', backgroundColor: 'var(--ps-accent-soft, #e6f5ed)' } : {}),
        ...(variant === 'quiet' ? { color: 'var(--ps-link, #16803c)', paddingInline: '8px' } : {}),
        ...(danger ? { backgroundColor: 'var(--ps-danger, #b3261e)', color: '#fff' } : {}),
      },
      '&&:hover': {
        transform: 'translateY(-1px)',
        ...(variant === 'primary' ? { backgroundColor: 'var(--ps-accent-strong, #126b40)' } : {}),
        ...(variant === 'secondary' ? { borderColor: 'var(--ps-accent, #1a8f57)', backgroundColor: 'var(--ps-accent-soft, #e6f5ed)' } : {}),
        ...(danger ? { backgroundColor: 'var(--ps-danger-text, #a23a36)' } : {}),
      },
    }}
    {...props}
  >{children}</MuiButton>;
}

export function Field({ label, id, hint, error, ...props }) {
  const required = Boolean(props.required);
  return <div className={`field${error ? ' field-invalid' : ''}`}>
    <label className="field-label" htmlFor={id}>{label}{required && <span aria-hidden="true" className="field-required"> *</span>}</label>
    <TextField
      id={id}
      className="field-control"
      hiddenLabel
      error={Boolean(error)}
      helperText={error || hint || undefined}
      variant="outlined"
      size="small"
      fullWidth
      sx={{
        '& .MuiInputBase-root': { minHeight: 42, borderRadius: '10px', color: 'var(--ps-text)', backgroundColor: 'var(--ps-surface)' },
        '& .MuiOutlinedInput-notchedOutline': { borderColor: 'var(--ps-border)' },
        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'var(--ps-border-strong)' },
        '& .Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: 'var(--ps-accent)', borderWidth: 1, boxShadow: '0 0 0 3px color-mix(in srgb, var(--ps-accent) 16%, transparent)' },
        '& .MuiInputBase-input': { padding: '10px 12px', fontSize: '13px' },
        '& .MuiFormHelperText-root': { marginLeft: 0, marginRight: 0, color: error ? 'var(--ps-danger-text)' : 'var(--ps-text-muted)' },
      }}
      {...props}
    />
  </div>;
}
