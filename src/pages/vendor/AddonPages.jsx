import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { useDialog } from '../../components/Dialog';
import { EmptyCard, ErrorCard, VendorPage, formatError, money, rowsOf, statusLabel, useLoad } from './shared';
import Icon, { SportLabel, addOnIcon } from '../../components/Icon';

export function VendorAddonsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const dialog = useDialog();
  const list = useLoad('/vendors/me/venues', []);
  const venues = rowsOf(list.data, 'venues');
  const selectedVenue = venues.find(item => item.id === searchParams.get('venueId')) || venues[0];
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const selectedVenueId = selectedVenue?.id;
  useEffect(() => {
    if (!selectedVenueId) return;
    const id = searchParams.get('venueId');
    if (id !== selectedVenueId) setSearchParams({ venueId: selectedVenueId }, { replace: true });
  }, [selectedVenueId, searchParams, setSearchParams]);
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
    if (!await dialog.confirm({ title: `Deactivate ${item.name}?`, message: 'Players will no longer see it at checkout. You can turn it back on later.', confirmLabel: 'Deactivate', tone: 'danger' })) return;
    try { await apiRequest(`/venues/${selectedVenue.id}/equipment/${item.id}`, { method: 'DELETE' }); await list.load(); setNotice('Add-on deactivated.'); }
    catch (requestError) { setError(requestError.message); }
  }
  return <VendorPage title="Equipment and add-ons" subtitle="Create rental and sale items; player checkout only offers matching sports equipment." actions={<><Button as={Link} to="/vendor/venues" variant="secondary"><Icon name="venue" size={17} />Back to Venue</Button><Button type="button" onClick={newItem}><Icon name="plus" size={17} />Add an item</Button></>}>
    <ErrorCard error={error || list.error} retry={list.load} />{notice && <div role="status" className="form-message form-message-success">{notice}</div>}
    <Card className="vendor-panel"><label className="vendor-field vendor-select-label" htmlFor="addon-venue">Venue<select id="addon-venue" value={selectedVenue?.id || ''} onChange={event => setSearchParams({ venueId: event.target.value })}>{venues.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {list.loading ? <p>Loading venue add-ons…</p> : !selectedVenue ? <p>Create a venue before adding equipment.</p> : items.length ? <div className="vendor-addon-list">{items.map(item => <article key={item.id}><span className="addon-icon addon-icon-lg" aria-hidden="true"><Icon name={addOnIcon(item.name, item.sport)} size={24} /></span><div className="vendor-addon-copy"><h3>{item.name} <span className={`status-pill ${item.active ? 'status-live' : ''}`}>{item.active ? 'Active' : 'Inactive'}</span></h3><p>{item.sport ? <SportLabel sport={item.sport} size={15} /> : 'All sports'} · {statusLabel(item.priceMode)} · {money(item.unitPricePKR)} · {item.quantityAvailable} available</p></div><div className="button-row"><Button type="button" variant="quiet" onClick={() => editItem(item)}><Icon name="edit" size={16} />Edit</Button><Button type="button" variant="quiet" onClick={() => remove(item)} disabled={!item.active}><Icon name="ban" size={16} />Deactivate</Button></div></article>)}</div> : <EmptyCard title="No add-ons yet"><p>Add equipment that can be rented or purchased during court booking.</p></EmptyCard>}
    </Card>
    {draft && <Card className="vendor-panel"><div className="vendor-panel-heading"><h2>{draft.id ? 'Edit add-on' : 'Add an add-on'}</h2><Button type="button" variant="quiet" onClick={() => setDraft(null)}>Close</Button></div><form className="vendor-form" onSubmit={save}>
      <div className="addon-name-field"><span className="addon-icon addon-icon-lg" aria-hidden="true" title="Icon players will see"><Icon name={addOnIcon(draft.name, draft.sport)} size={24} /></span><Field id="addon-name" label="Item name" hint="The icon updates from the name, e.g. “Football”, “Cricket bat”, “Shuttlecocks”, “Bibs”." value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} required maxLength={120} /></div>
      <label className="vendor-field" htmlFor="addon-sport">Sport<select id="addon-sport" value={draft.sport} onChange={event => setDraft({ ...draft, sport: event.target.value })}><option value="">Available for all sports</option>{(selectedVenue?.sports || []).map(sport => <option key={sport} value={sport}>{sport}</option>)}</select></label>
      <label className="vendor-field" htmlFor="addon-mode">Type<select id="addon-mode" value={draft.priceMode} onChange={event => setDraft({ ...draft, priceMode: event.target.value })}><option value="rental">Rental</option><option value="sale">Sale</option></select></label>
      <Field id="addon-price" label="Unit price (PKR)" type="number" min="0" max="10000000" value={draft.unitPricePKR} onChange={event => setDraft({ ...draft, unitPricePKR: event.target.value })} required />
      <Field id="addon-quantity" label="Available quantity" type="number" min="0" max="1000000" value={draft.quantityAvailable} onChange={event => setDraft({ ...draft, quantityAvailable: event.target.value })} required />
      <label className="vendor-check-control vendor-span"><input type="checkbox" checked={draft.active} onChange={event => setDraft({ ...draft, active: event.target.checked })} /> Available to players</label>
      <div className="vendor-form-actions vendor-span"><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save add-on'}</Button><Button type="button" variant="secondary" onClick={() => setDraft(null)}>Cancel</Button></div>
    </form></Card>}
  </VendorPage>;
}
