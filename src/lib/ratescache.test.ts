import { afterEach, describe, expect, it, vi } from 'vitest';
import { cachedOffers } from './xotelo';

const stay = { checkin: '2027-01-14', checkout: '2027-01-16', adults: 2, rooms: 1 };
const answer = (rates: unknown[]) => new Response(JSON.stringify({ result: { rates } }), { status: 200 });

afterEach(() => vi.unstubAllGlobals());

describe('shared rates cache', () => {
  it('asks TripAdvisor once for visitors asking at the same moment, and again only after 15 minutes', async () => {
    const fetch = vi.fn(async () => answer([{ code: 'BookingCom', rate: 100 }]));
    vi.stubGlobal('fetch', fetch);
    const t = Date.parse('2026-12-16T10:00:00Z');
    const [a, b] = await Promise.all([cachedOffers('g1-d1', stay, 3.7, t), cachedOffers('g1-d1', stay, 3.7, t)]);
    expect(a).toEqual([{ site: 'booking', price: 370 }]);
    expect(b).toEqual(a);
    expect(fetch).toHaveBeenCalledTimes(1);
    await cachedOffers('g1-d1', stay, 3.7, t + 14 * 60_000);
    expect(fetch).toHaveBeenCalledTimes(1);
    await cachedOffers('g1-d1', stay, 3.7, t + 16 * 60_000);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('keeps an empty answer only 2 minutes', async () => {
    const fetch = vi.fn(async () => answer([]));
    vi.stubGlobal('fetch', fetch);
    const t = Date.parse('2026-12-16T11:00:00Z');
    expect(await cachedOffers('g1-d2', stay, 3.7, t)).toEqual([]);
    const calls = fetch.mock.calls.length; // an empty answer is asked twice (see hotelOffers)
    await cachedOffers('g1-d2', stay, 3.7, t + 60_000);
    expect(fetch.mock.calls.length).toBe(calls);
    await cachedOffers('g1-d2', stay, 3.7, t + 3 * 60_000);
    expect(fetch.mock.calls.length).toBeGreaterThan(calls);
  });

  it('keeps different stays apart', async () => {
    const fetch = vi.fn(async () => answer([{ code: 'Agoda', rate: 50 }]));
    vi.stubGlobal('fetch', fetch);
    const t = Date.parse('2026-12-16T12:00:00Z');
    await cachedOffers('g1-d3', stay, 3.7, t);
    await cachedOffers('g1-d3', { ...stay, adults: 3 }, 3.7, t);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
