/**
 * Road purse and pack. Stops and rations stay social beats.
 * Joining and leaving the company is the travel roster.
 */

import type { CSSProperties } from 'react';
import { getFood } from '../data/social/foodCatalog';
import { FOOD_REGION_LABEL, FOOD_REGIONS } from '../data/social/foodRegions';
import type { FoodRegion } from '../data/social/foodTypes';
import type { PartyPantry } from '../utils/social/partyPantry';

const stripStyle: CSSProperties = {
  border: '1px solid rgba(125, 211, 252, 0.28)',
  borderRadius: 14,
  padding: '12px 16px',
  background:
    'linear-gradient(180deg, rgba(20, 32, 44, 0.95) 0%, rgba(12, 18, 26, 0.98) 100%)',
  fontSize: 13,
  lineHeight: 1.45,
};

const labelStyle: CSSProperties = {
  fontSize: 11,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  opacity: 0.55,
  marginRight: 8,
};

const joinStyle: CSSProperties = {
  padding: '3px 8px',
  fontSize: 11,
  borderRadius: 6,
  border: '1px solid rgba(125, 211, 252, 0.35)',
  background: 'rgba(125, 211, 252, 0.1)',
  color: '#e8eef5',
  cursor: 'pointer',
};

export interface RoadTraveler {
  id: string;
  name: string;
  satiety01: number;
  bladder01?: number;
  bowel01?: number;
}

export function FoodPantryStrip({
  pantry,
  travelers,
  joiners,
  onJoin,
  onLeave,
  onRegion,
}: {
  pantry: PartyPantry;
  travelers: RoadTraveler[];
  joiners: { id: string; name: string }[];
  onJoin: (id: string) => void;
  onLeave: (id: string) => void;
  onRegion: (region: FoodRegion) => void;
}) {
  const stock = Object.entries(pantry.servings)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${getFood(id)?.label ?? id} ×${n}`);
  const plates =
    pantry.plates.length === 0
      ? 'none set aside'
      : pantry.plates
          .map((plate) => {
            const label = getFood(plate.foodId)?.label ?? plate.foodId;
            return `${label} for ${plate.forUnitId.replace(/^unit_/, '')}`;
          })
          .join(' · ');

  return (
    <div style={stripStyle}>
      <div style={{ marginBottom: 6 }}>
        <span style={labelStyle}>Road</span>
        <strong>{pantry.gold} gold</strong>
        <span style={{ opacity: 0.45 }}> · </span>
        <label>
          <span style={labelStyle}>Region</span>
          <select
            aria-label="Forage region"
            value={pantry.region ?? 'lycia'}
            onChange={(event) => onRegion(event.target.value as FoodRegion)}
            style={{ ...joinStyle, padding: '2px 6px' }}
          >
            {FOOD_REGIONS.map((id) => (
              <option key={id} value={id}>
                {FOOD_REGION_LABEL[id]}
              </option>
            ))}
          </select>
        </label>
        <span style={{ opacity: 0.45 }}> · </span>
        <span>
          {travelers.length === 0
            ? 'no one traveling'
            : `${travelers.length} on the road`}
        </span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
        {travelers.map((traveler) => (
          <span key={traveler.id} style={{ opacity: 0.9 }}>
            {traveler.name} {(traveler.satiety01 * 100).toFixed(0)}%
            {traveler.bladder01 != null
              ? ` · bladder ${(traveler.bladder01 * 100).toFixed(0)}%`
              : ''}
            {traveler.bowel01 != null
              ? ` · bowel ${(traveler.bowel01 * 100).toFixed(0)}%`
              : ''}
            <button
              type="button"
              style={{ ...joinStyle, marginLeft: 6 }}
              onClick={() => onLeave(traveler.id)}
            >
              leaves
            </button>
          </span>
        ))}
        {joiners.map((joiner) => (
          <button
            key={joiner.id}
            type="button"
            style={joinStyle}
            onClick={() => onJoin(joiner.id)}
          >
            {joiner.name} joins the road
          </button>
        ))}
      </div>
      <div style={{ opacity: 0.85 }}>
        {stock.length > 0 ? stock.join(' · ') : 'The pack is empty.'}
      </div>
      <div style={{ opacity: 0.65, marginTop: 2 }}>Plates: {plates}</div>
    </div>
  );
}
