export const MATERIAL_LABELS = Object.freeze({
  herbs: "สมุนไพร",
  berries: "เบอร์รี่",
  ore: "แร่ทองแดง",
});

export const POTION_RECIPE = Object.freeze({ herbs: 2, berries: 1 });
export const MAX_POTIONS = 99;

export function resourceKey(areaId, resourceId) {
  return `${areaId}:${resourceId}`;
}

export function getResourceCooldownMs(state, areaId, resource, now = Date.now()) {
  const harvestedAt = Number(state.resourceHarvestedAt?.[resourceKey(areaId, resource.id)]) || 0;
  if (harvestedAt <= 0) return 0;

  const elapsed = Math.max(0, now - harvestedAt);
  return Math.max(0, resource.respawnMs - elapsed);
}

export function gatherResource(state, areaId, resource, now = Date.now()) {
  const cooldownMs = getResourceCooldownMs(state, areaId, resource, now);
  if (cooldownMs > 0) return { success: false, cooldownMs, gathered: [] };

  const key = resourceKey(areaId, resource.id);
  state.resourceHarvestedAt ??= {};
  state.materials ??= {};
  state.resourceHarvestedAt[key] = now;

  const gathered = Object.entries(resource.yields).map(([material, amount]) => {
    const count = Math.max(0, Math.floor(Number(amount) || 0));
    state.materials[material] = (state.materials[material] ?? 0) + count;
    return { material, amount: count, label: MATERIAL_LABELS[material] ?? material };
  }).filter(({ amount }) => amount > 0);

  return { success: true, cooldownMs: 0, gathered };
}

export function craftPotion(state) {
  state.materials ??= {};
  const hasIngredients = Object.entries(POTION_RECIPE).every(
    ([material, amount]) => (state.materials[material] ?? 0) >= amount,
  );

  if (!hasIngredients) return { success: false, reason: "ingredients" };
  if (state.potions >= MAX_POTIONS) return { success: false, reason: "capacity" };

  for (const [material, amount] of Object.entries(POTION_RECIPE)) {
    state.materials[material] -= amount;
  }
  state.potions += 1;
  return { success: true, potionCount: state.potions };
}
