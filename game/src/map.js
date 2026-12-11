// The spire map: rows of ink-stained nodes joined by paths, climbed bottom to top. Every node
// leads somewhere; the last row holds a single boss. Generation is fully seeded.

import { NODE, RUN } from './config.js';
import { randInt, weighted } from './random.js';

/** Where a node sits horizontally, as a 0..1 fraction of the map width. */
export function nodeX(row, index) {
  return (index + 1) / (row.length + 1);
}

/** Where a node sits vertically, as a 0..1 fraction of the map height (0 = top, 1 = bottom). */
export function nodeY(row, index) {
  return 1 - row / (RUN.rows - 1);
}

function nearestNode(candidates, targetRow, x) {
  let best = candidates[0];
  let bestDist = Infinity;
  for (const node of candidates) {
    const dist = Math.abs(nodeX(targetRow, node.index) - x);
    if (dist < bestDist) {
      bestDist = dist;
      best = node;
    }
  }
  return best;
}

export function generateMap(rng) {
  const rows = [];
  for (let r = 0; r < RUN.rows; r += 1) {
    const isBossRow = r === RUN.rows - 1;
    const count = isBossRow ? 1 : r === 0 ? 3 : randInt(rng, 2, 3);
    const row = [];
    for (let i = 0; i < count; i += 1) {
      let type;
      if (isBossRow) type = 'boss';
      else if (r === 0) type = 'battle';
      else if (r === 1) type = weighted(rng, Object.entries(NODE.rowOneWeights));
      else type = weighted(rng, Object.entries(NODE.weights));
      row.push({ row: r, index: i, type, next: [] });
    }
    rows.push(row);
  }

  // Paths: every node gets at least one child, some get two, and every child has a parent.
  for (let r = 0; r < RUN.rows - 1; r += 1) {
    const here = rows[r];
    const there = rows[r + 1];
    for (const node of here) {
      node.next.push(nearestNode(there, there, nodeX(here, node.index)).index);
    }
    for (const child of there) {
      const hasParent = here.some((node) => node.next.includes(child.index));
      if (!hasParent) {
        const x = nodeX(there, child.index);
        const parent = nearestNode(here, here, x);
        parent.next.push(child.index);
      }
    }
    for (const node of here) {
      if (rng() < 0.45) {
        const alt = there.filter((child) => !node.next.includes(child.index));
        if (alt.length > 0) node.next.push(nearestNode(alt, there, nodeX(here, node.index)).index);
      }
    }
  }

  return { rows };
}