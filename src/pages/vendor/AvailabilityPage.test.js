import { toRanges } from './AvailabilityPage';

describe('blocking court times', () => {
  it('joins back-to-back slots into one block and keeps gaps apart', () => {
    const slots = [['09:00', '10:00'], ['10:00', '11:00'], ['11:00', '12:00'], ['14:00', '15:00']].map(([startTime, endTime]) => ({ startTime, endTime }));
    expect(toRanges(slots)).toEqual([{ startTime: '09:00', endTime: '12:00' }, { startTime: '14:00', endTime: '15:00' }]);
  });
  it('returns nothing when no slot is selected', () => { expect(toRanges([])).toEqual([]); });
});
