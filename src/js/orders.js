// Order list in memory: merging screenshots of the same order and user edits.

export const state = { orders: [], activeId: null };

const USER_FIELDS = { customPrice: null, drivenKm: null, drivenKmOut: null, drivenKmBack: null };

// Merges a freshly extracted order into the list. Known values are kept; gaps are filled.
export function mergeOrder(incoming) {
  let existing = state.orders.find(order => order.id === incoming.id);
  if (!existing) {
    existing = { ...incoming, ...USER_FIELDS, routeMinutes: null, routeMinutesReturn: null };
    state.orders.push(existing);
  } else {
    for (const [key, value] of Object.entries(incoming)) {
      if (value != null && (existing[key] == null || existing[key] === false)) existing[key] = value;
    }
  }
  if (existing.customPrice == null && existing.offerPrice != null) existing.customPrice = existing.offerPrice;
  return existing;
}

export const findOrder = id => state.orders.find(order => order.id === id);

export function removeOrder(id) {
  state.orders = state.orders.filter(order => order.id !== id);
  if (state.activeId === id) state.activeId = state.orders[0]?.id ?? null;
}

export function selectNeighbour(direction) {
  const index = state.orders.findIndex(order => order.id === state.activeId);
  const next = state.orders[index + direction];
  if (next) state.activeId = next.id;
  return !!next;
}
