import { describe, it, expect, vi } from 'vitest';
import { eventPosterUrl, toMapEvent } from '../mapEvents';
import { BUNDLED_SOCIETIES } from '../../data/societies';
import { SUPABASE_URL } from '../../services/supabase/config';

vi.mock('../../services/spolky/supabaseClient', () => ({ supabase: { from: vi.fn() } }));

// RE-007: a poster is a path in reIS's own public bucket, never a URL.
const row = {
  id: 'p',
  association_id: 'supef',
  title: 'Pro Dobro Vánoc',
  category: 'party',
  date: '2026-12-08',
  end_date: null,
  time: '10:00',
  venue_kind: 'tba',
  room_code: null,
  coord_lng: null,
  coord_lat: null,
  location: null,
  url: null,
};

describe('event posters', () => {
  it('a path becomes a URL in the event-posters bucket', () => {
    expect(
      toMapEvent({ ...row, image_path: 'supef/pro-dobro-vanoc.webp' }, BUNDLED_SOCIETIES).imageUrl
    ).toBe(`${SUPABASE_URL}/storage/v1/object/public/event-posters/supef/pro-dobro-vanoc.webp`);
  });

  it('no column, or an empty one, is no poster', () => {
    expect(toMapEvent(row, BUNDLED_SOCIETIES).imageUrl).toBeNull();
    expect(toMapEvent({ ...row, image_path: null }, BUNDLED_SOCIETIES).imageUrl).toBeNull();
    expect(eventPosterUrl('')).toBeNull();
  });

  it('refuses a full URL and a climb out of the bucket', () => {
    expect(eventPosterUrl('https://cdn.example.com/poster.jpg')).toBeNull();
    expect(eventPosterUrl('//cdn.example.com/poster.jpg')).toBeNull();
    expect(eventPosterUrl('supef/../../society-logos/x.png')).toBeNull();
  });
});
