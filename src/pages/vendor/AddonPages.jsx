import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { EmptyCard, ErrorCard, VendorPage, formatError, money, rowsOf, statusLabel, useLoad } from './shared';

export function VendorAddonsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const list = useLoad('/vendors/me/venues', []);
  const venues = rowsOf(list.data, 'venues');
  const selectedVenue = venues.find(item => item.id === searchParams.get('venueId')) || venues[0];
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!selectedVenue) return;
    const id = searchParams.get('venueId');
    if (id !== selectedVenue.id) setSearchParams({ venueId: selectedVenue.id }, { replace: true });
  }, [selectedVenue?.id, searchParams, setSearchParams]);
  const items = selectedVenue?.equipment || [];
  function newItem() { setDraft({ id: '', name: '', sport: '', priceMode: 'rental', unitPricePKR: '', quantityAvailable: '1', active: true }); setError(''); }
  function editItem(item) { setDraft({ ...item, sport: item.sport || '', unitPricePKR: String(item.unitPricePKR), quantityAvailable: String(item.quantityAvailable) }); setError(''); }
  async function save(event) {
    event.preventDefault(); if (!selectedVenue) return;
    setSaving(true); setError(''); setNotice('');
    const body = { name: draft.name.trim(), sport: draft.sport || null, priceMode: draft.priceMode.toUpperCase(), unitPricePKR: Number(draft.unitPricePKR), quantityAvailable: Number(draft.quantityAvailable), active: Boolean(draft.active) };
    try {
      if (draft.id) await apiRequest(`/venues/${selectedVenue.id}/equipment/${draft.id}`, { method: 'PATCH', body });
      else await apiRequest(`/venues/${selectedVenue.id}/equipment`, { method: 'POST', body });
      setDraft(null); setNotice('Add-on saved. Player checkout filters items by the selected court sport.'); await list.load();
    } catch (requestError) { setError(formatError(requestError)); }
    finally { setSaving(false); }
  }
  async function remove(item) {
    if (!window.confirm(`Deactivate ${item.name}?`)) return;
    try { await apiRequest(`/venues/${selectedVenue.id}/equipment/${item.id}`, { method: 'DELETE' }); await list.load(); setNotice('Add-on deactivated.'); }
    catch (requestError) { setError(requestError.message); }
  }
  return <VendorPage title="Equipment and add-ons" subtitle="Create rental and sale items; player checkout only offers matching sports equipment." actions={<Button type="button" onClick={newItem}>Add an item</Button>}>
    <ErrorCard error={error || list.error} retry={list.load} />{notice && <div role="status" className="form-message form-message-success">{notice}</div>}
    <Card className="vendor-panel"><label className="vendor-field vendor-select-label" htmlFor="addon-venue">Venue<select id="addon-venue" value={selectedVenue?.id || ''} onChange={event => setSearchParams({ venueId: event.target.value })}>{venues.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {list.loading ? <p>Loading venue add-ons…</p> : !selectedVenue ? <p>Create a venue before adding equipment.</p> : items.length ? <div className="vendor-addon-list">{items.map(item => <article key={item.id}><div><h3>{item.name} <span className={`status-pill ${item.active ? 'status-live' : ''}`}>{item.active ? 'Active' : 'Inactive'}</span></h3><p>{item.sport || 'All sports'} · {statusLabel(item.priceMode)} · {money(item.unitPricePKR)} · {item.quantityAvailable} available</p></div><div className="button-row"><Button type="button" variant="quiet" onClick={() => editItem(item)}>Edit</Button><Button type="button" variant="quiet" onClick={() => remove(item)} disabled={!item.active}>Deactivate</Button></div></article>)}</div> : <EmptyCard title="No add-ons yet"><p>Add equipment that can be rented or purchased during court booking.</p></EmptyCard>}
    </Card>
    {draft && <Card className="vendor-panel"><div className="vendor-panel-heading"><h2>{draft.id ? 'Edit add-on' : 'Add an add-on'}</h2><Button type="button" variant="quiet" onClick={() => setDraft(null)}>Close</Button></div><form className="vendor-form" onSubmit={save}>
      <Field id="addon-name" label="Item name" value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} required maxLength={120} />
      <label className="vendor-field" htmlFor="addon-sport">Sport<select id="addon-sport" value={draft.sport} onChange={event => setDraft({ ...draft, sport: event.target.value })}><option value="">Available for all sports</option>{(selectedVenue?.sports || []).map(sport => <option key={sport} value={sport}>{sport}</option>)}</select></label>
      <label className="vendor-field" htmlFor="addon-mode">Type<select id="addon-mode" value={draft.priceMode} onChange={event => setDraft({ ...draft, priceMode: event.target.value })}><option value="rental">Rental</option><option value="sale">Sale</option></select></label>
      <Field id="addon-price" label="Unit price (PKR)" type="number" min="0" max="10000000" value={draft.unitPricePKR} onChange={event => setDraft({ ...draft, unitPricePKR: event.target.value })} required />
      <Field id="addon-quantity" label="Available quantity" type="number" min="0" max="1000000" value={draft.quantityAvailable} onChange={event => setDraft({ ...draft, quantityAvailable: event.target.value })} required />
      <label className="vendor-check-control vendor-span"><input type="checkbox" checked={draft.active} onChange={event => setDraft({ ...draft, active: event.target.checked })} /> Available to players</label>
      <div className="vendor-form-actions vendor-span"><Button disabled={saving}>{saving ? 'Saving…' : 'Save add-on'}</Button><Button type="button" variant="secondary" onClick={() => setDraft(null)}>Cancel</Button></div>
    </form></Card>}
  </VendorPage>;
}
