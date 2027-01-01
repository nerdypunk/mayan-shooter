// What the weapon in hand is doing right now, for its model, sound and effects. Written by weapons/, read by anyone.
export const weaponLive = {
  /** 0..1 how fast the barrels turn (serpiente). */
  spin: 0,
  /** 0..1 how hot it is from steady fire (serpiente). From HOT on, its rounds burn: more damage, looser aim. */
  heat: 0,
  /** The trigger is down and the weapon has ammo. */
  firing: false,
};
export const HOT = 0.6;
