import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { listDetailedCharacters } from '../data/detailedPlaceholderCharacters';
import type { Sex, Unit as DetailedUnit } from '../types/characters';
import { getEffectiveMovement } from '../utils/combat/effectiveMovement';

const MAP_SIZE = 10;
const UNIT_DRAG_TYPE = 'application/x-whitefeather-unit';

const SEX_COLOR: Record<Sex, string> = {
  F: '#f9a8d4',
  M: '#7dd3fc',
};

interface Placement {
  unitId: string;
  x: number;
  y: number;
}

function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

function sexColor(sex: Sex): string {
  return SEX_COLOR[sex];
}

const ORTHOGONAL: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * Tiles this unit can stop on, plus the attack ring around them.
 * Movement is orthogonal and costs 1 per tile, up to `movement`.
 * Other occupants block the path and cannot be stopped on.
 * Attack tiles are the orthogonal neighbors of any stop tile that are not themselves stops.
 */
function reachableTiles(input: {
  x: number;
  y: number;
  movement: number;
  blocked: ReadonlySet<string>;
}): { move: Set<string>; attack: Set<string> } {
  const budget = Math.max(0, Math.floor(input.movement));
  const stepsTo = new Map<string, number>();
  const origin = tileKey(input.x, input.y);
  stepsTo.set(origin, 0);
  const queue: Array<{ x: number; y: number; steps: number }> = [
    { x: input.x, y: input.y, steps: 0 },
  ];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || current.steps >= budget) continue;
    for (const [dx, dy] of ORTHOGONAL) {
      const x = current.x + dx;
      const y = current.y + dy;
      if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) continue;
      const key = tileKey(x, y);
      if (input.blocked.has(key)) continue;
      const steps = current.steps + 1;
      const previous = stepsTo.get(key);
      if (previous !== undefined && previous <= steps) continue;
      stepsTo.set(key, steps);
      queue.push({ x, y, steps });
    }
  }

  const move = new Set(stepsTo.keys());
  const attack = new Set<string>();
  for (const key of move) {
    const [x, y] = key.split(',').map(Number);
    for (const [dx, dy] of ORTHOGONAL) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_SIZE || ny >= MAP_SIZE) continue;
      const next = tileKey(nx, ny);
      if (!move.has(next)) attack.add(next);
    }
  }
  return { move, attack };
}

/**
 * Default 10×10 test map. Playable units (left) show their name.
 * NPC units (right) show their class. Either can be dragged onto a tile.
 * A tile stores the character id. The name drawn on it is only the label.
 * Left-click an occupant to show where they can move and the adjacent attack ring.
 */
export function CombatMap() {
  const cast = useMemo(() => listDetailedCharacters(), []);
  const byId = useMemo(() => {
    const map = new Map<string, DetailedUnit>();
    for (const unit of cast) map.set(unit.id, unit);
    return map;
  }, [cast]);
  const roster = useMemo(
    () => cast.filter((unit) => unit.allegiance === 'player' || unit.allegiance === 'ally'),
    [cast]
  );
  const npcs = useMemo(
    () => cast.filter((unit) => unit.allegiance === 'enemy'),
    [cast]
  );

  const [placements, setPlacements] = useState<Placement[]>([]);
  const [hoverTile, setHoverTile] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const draggingId = useRef<string | null>(null);
  /** Drop unmounts the dragged label before dragend, so a sticky flag never clears. */
  const ignoreClickUntil = useRef(0);

  const placementByTile = useMemo(() => {
    const map = new Map<string, string>();
    for (const placement of placements) {
      map.set(tileKey(placement.x, placement.y), placement.unitId);
    }
    return map;
  }, [placements]);
  const placedIds = useMemo(
    () => new Set(placements.map((placement) => placement.unitId)),
    [placements]
  );

  const reach = useMemo(() => {
    const origin = placements.find((placement) => placement.unitId === selectedId);
    const unit = selectedId ? byId.get(selectedId) : undefined;
    if (!origin || !unit) return { move: new Set<string>(), attack: new Set<string>() };
    const blocked = new Set<string>();
    for (const placement of placements) {
      if (placement.unitId !== unit.id) blocked.add(tileKey(placement.x, placement.y));
    }
    return reachableTiles({
      x: origin.x,
      y: origin.y,
      movement: getEffectiveMovement(unit),
      blocked,
    });
  }, [byId, placements, selectedId]);

  useEffect(() => {
    if (selectedId && !placedIds.has(selectedId)) setSelectedId(null);
  }, [placedIds, selectedId]);

  const placeUnit = (unitId: string, x: number, y: number) => {
    if (!byId.has(unitId)) return;
    if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) return;
    setPlacements((prev) => {
      const from = prev.find((placement) => placement.unitId === unitId);
      if (from && from.x === x && from.y === y) return prev;
      const occupied = prev.find(
        (placement) => placement.x === x && placement.y === y && placement.unitId !== unitId
      );
      const next = prev.filter(
        (placement) => placement.unitId !== unitId && !(placement.x === x && placement.y === y)
      );
      next.push({ unitId, x, y });
      if (occupied && from) {
        next.push({ unitId: occupied.unitId, x: from.x, y: from.y });
      }
      return next;
    });
  };

  const liftUnit = (unitId: string) => {
    setPlacements((prev) => prev.filter((placement) => placement.unitId !== unitId));
  };

  const knownUnitId = (raw: string | null | undefined): string | null => {
    const id = raw?.trim();
    return id && byId.has(id) ? id : null;
  };

  const readDragId = (event: DragEvent): string | null => {
    // The ref is the id captured at drag start. text/plain can be the visible
    // name ("Amberyl") once the browser builds the drag image, and that name
    // is not a character.
    return (
      knownUnitId(draggingId.current) ||
      knownUnitId(event.dataTransfer.getData(UNIT_DRAG_TYPE)) ||
      knownUnitId(event.dataTransfer.getData('text/plain'))
    );
  };

  const swallowFollowingClick = () => {
    ignoreClickUntil.current = performance.now() + 400;
  };

  const onTileClick = (unitId: string | undefined) => {
    if (performance.now() < ignoreClickUntil.current) return;
    const id = knownUnitId(unitId);
    if (!id) {
      setSelectedId(null);
      return;
    }
    setSelectedId((current) => (current === id ? null : id));
  };

  const onDragStartUnit = (event: DragEvent, unitId: string) => {
    const id = knownUnitId(unitId);
    if (!id) return;
    draggingId.current = id;
    event.dataTransfer.setData(UNIT_DRAG_TYPE, id);
    event.dataTransfer.setData('text/plain', id);
    event.dataTransfer.effectAllowed = 'move';
  };

  const onDragEndUnit = () => {
    draggingId.current = null;
    setHoverTile(null);
    swallowFollowingClick();
  };

  const acceptDrag = (event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  };

  const onTileDragOver = (event: DragEvent, key: string) => {
    acceptDrag(event);
    if (hoverTile !== key) setHoverTile(key);
  };

  const onTileDrop = (event: DragEvent, x: number, y: number) => {
    event.preventDefault();
    const unitId = readDragId(event);
    setHoverTile(null);
    draggingId.current = null;
    swallowFollowingClick();
    if (unitId) placeUnit(unitId, x, y);
  };

  const onRosterDragOver = (event: DragEvent) => {
    acceptDrag(event);
  };

  const onRosterDrop = (event: DragEvent) => {
    event.preventDefault();
    const unitId = readDragId(event);
    draggingId.current = null;
    setHoverTile(null);
    swallowFollowingClick();
    if (unitId) liftUnit(unitId);
  };

  return (
    <section className="combat-map" aria-label="Combat test map" style={frameStyle}>
      <RosterColumn
        title="Roster"
        units={roster}
        labelOf={(unit) => unit.name}
        placedIds={placedIds}
        onDragStartUnit={onDragStartUnit}
        onDragEndUnit={onDragEndUnit}
        onDragEnter={acceptDrag}
        onDragOver={onRosterDragOver}
        onDrop={onRosterDrop}
      />

      <div style={mapFrameStyle}>
        <div style={mapCaptionStyle}>Test map · {MAP_SIZE}×{MAP_SIZE}</div>
        <div
          role="grid"
          aria-label={`${MAP_SIZE} by ${MAP_SIZE} test map`}
          style={gridStyle}
          onDragEnter={acceptDrag}
          onDragOver={acceptDrag}
        >
          {Array.from({ length: MAP_SIZE }, (_, y) =>
            Array.from({ length: MAP_SIZE }, (_, x) => {
              const key = tileKey(x, y);
              const unitId = placementByTile.get(key);
              const unit = unitId ? byId.get(unitId) : undefined;
              const hovered = hoverTile === key;
              const selected = unit?.id === selectedId;
              const reachKind = reach.move.has(key)
                ? 'move'
                : reach.attack.has(key)
                  ? 'attack'
                  : null;
              const occupantWash = unit ? `${sexColor(unit.sex)}22` : null;
              let background = unit
                ? `${sexColor(unit.sex)}18`
                : 'rgba(255,255,255,0.03)';
              if (reachKind === 'move') {
                background = occupantWash
                  ? `linear-gradient(${occupantWash}, ${occupantWash}), rgba(120, 168, 140, 0.38)`
                  : 'rgba(120, 168, 140, 0.38)';
              } else if (reachKind === 'attack') {
                background = occupantWash
                  ? `linear-gradient(${occupantWash}, ${occupantWash}), rgba(176, 112, 72, 0.42)`
                  : 'rgba(176, 112, 72, 0.42)';
              }
              if (hovered) {
                background = `linear-gradient(rgba(255,255,255,0.14), rgba(255,255,255,0.14)), ${background}`;
              }
              const rangeNote =
                reachKind === 'move'
                  ? ', in move range'
                  : reachKind === 'attack'
                    ? ', in attack range'
                    : '';
              return (
                <div
                  key={key}
                  role="gridcell"
                  aria-selected={selected || undefined}
                  data-unit-id={unit?.id}
                  data-reach={reachKind ?? undefined}
                  aria-label={
                    unit
                      ? `${unit.name}, column ${x + 1}, row ${y + 1}${selected ? ', selected' : ''}${rangeNote}`
                      : `Empty, column ${x + 1}, row ${y + 1}${rangeNote}`
                  }
                  title={
                    reachKind === 'move' ? 'Move' : reachKind === 'attack' ? 'Attack' : undefined
                  }
                  onClick={() => onTileClick(unit?.id)}
                  onDragEnter={acceptDrag}
                  onDragOver={(event) => onTileDragOver(event, key)}
                  onDragLeave={() => {
                    if (hoverTile === key) setHoverTile(null);
                  }}
                  onDrop={(event) => onTileDrop(event, x, y)}
                  style={{
                    ...cellStyle,
                    cursor: unit ? 'pointer' : 'default',
                    borderColor: selected
                      ? 'rgba(255,255,255,0.92)'
                      : hovered
                        ? 'rgba(255,255,255,0.55)'
                        : unit
                          ? `${sexColor(unit.sex)}88`
                          : 'rgba(255,255,255,0.14)',
                    boxShadow: selected ? 'inset 0 0 0 1px rgba(255,255,255,0.8)' : undefined,
                    background,
                  }}
                >
                  {unit ? (
                    <span
                      draggable
                      data-unit-id={unit.id}
                      title={unit.name}
                      onDragStart={(event) => onDragStartUnit(event, unit.id)}
                      onDragEnd={onDragEndUnit}
                      style={{ ...tokenStyle, color: sexColor(unit.sex) }}
                    >
                      {unit.name}
                    </span>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </div>

      <RosterColumn
        title="NPCs"
        units={npcs}
        labelOf={(unit) => unit.class ?? 'NPC'}
        placedIds={placedIds}
        onDragStartUnit={onDragStartUnit}
        onDragEndUnit={onDragEndUnit}
        onDragEnter={acceptDrag}
        onDragOver={onRosterDragOver}
        onDrop={onRosterDrop}
      />

      <style>{`
        @media (max-width: 680px) {
          .combat-map { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </section>
  );
}

function RosterColumn({
  title,
  units,
  labelOf,
  placedIds,
  onDragStartUnit,
  onDragEndUnit,
  onDragEnter,
  onDragOver,
  onDrop,
}: {
  title: string;
  units: DetailedUnit[];
  labelOf: (unit: DetailedUnit) => string;
  placedIds: Set<string>;
  onDragStartUnit: (event: DragEvent, unitId: string) => void;
  onDragEndUnit: () => void;
  onDragEnter: (event: DragEvent) => void;
  onDragOver: (event: DragEvent) => void;
  onDrop: (event: DragEvent) => void;
}) {
  return (
    <aside
      aria-label={title}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDrop={onDrop}
      style={columnStyle}
    >
      <div style={columnTitleStyle}>{title}</div>
      <ul style={listStyle}>
        {units.map((unit) => {
          const placed = placedIds.has(unit.id);
          const color = sexColor(unit.sex);
          return (
            <li key={unit.id} style={listItemStyle}>
              <div
                draggable
                data-unit-id={unit.id}
                title={placed ? `${unit.name} · on the map` : unit.name}
                onDragStart={(event) => onDragStartUnit(event, unit.id)}
                onDragEnd={onDragEndUnit}
                style={{
                  ...chipStyle,
                  color,
                  borderColor: `${color}55`,
                  opacity: placed ? 0.45 : 1,
                }}
              >
                {labelOf(unit)}
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

const frameStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '132px minmax(0, 1fr) 132px',
  gap: 16,
  alignItems: 'start',
  width: 'min(1100px, 100%)',
  margin: '0 auto 32px',
};

const columnStyle: CSSProperties = {
  minHeight: 120,
  maxHeight: 'min(70vh, 720px)',
  overflowY: 'auto',
  padding: '8px 8px 12px',
  borderRadius: 10,
  border: '1px solid rgba(255,255,255,0.1)',
  background: 'rgba(0,0,0,0.28)',
};

const columnTitleStyle: CSSProperties = {
  fontSize: 11,
  letterSpacing: 0.8,
  textTransform: 'uppercase',
  opacity: 0.55,
  marginBottom: 8,
};

const listStyle: CSSProperties = {
  listStyle: 'none',
  margin: 0,
  padding: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
};

const listItemStyle: CSSProperties = { margin: 0 };

const chipStyle: CSSProperties = {
  cursor: 'grab',
  userSelect: 'none',
  fontSize: 13,
  lineHeight: 1.3,
  padding: '4px 2px',
  borderBottom: '1px solid',
};

const mapFrameStyle: CSSProperties = {
  minWidth: 0,
};

const mapCaptionStyle: CSSProperties = {
  textAlign: 'center',
  fontSize: 11,
  letterSpacing: 0.6,
  textTransform: 'uppercase',
  opacity: 0.55,
  marginBottom: 8,
};

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: `repeat(${MAP_SIZE}, minmax(0, 1fr))`,
  gridTemplateRows: `repeat(${MAP_SIZE}, minmax(0, 1fr))`,
  aspectRatio: '1',
  width: '100%',
  gap: 2,
  padding: 6,
  boxSizing: 'border-box',
  borderRadius: 10,
  border: '1px solid rgba(255,255,255,0.18)',
  background: 'rgba(0,0,0,0.4)',
};

const cellStyle: CSSProperties = {
  minWidth: 0,
  minHeight: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  overflow: 'hidden',
  border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: 2,
  background: 'rgba(255,255,255,0.03)',
};

const tokenStyle: CSSProperties = {
  cursor: 'grab',
  userSelect: 'none',
  fontSize: 9,
  lineHeight: 1.1,
  textAlign: 'center',
  wordBreak: 'break-word',
  padding: '0 1px',
  maxHeight: '100%',
  overflow: 'hidden',
};
