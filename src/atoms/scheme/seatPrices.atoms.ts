import {atom} from 'jotai';

import {selectedSectorAtom} from '@atoms/scheme/sector.atoms';
import {
  sessionOrderAtom,
  sessionOrderSchemesAtom,
} from '@atoms/session/sessionOrder.atoms';
import {collectPrices, PriceOption} from '@utils/priceFilter';

export type SeatPrice = PriceOption;

export const selectedSeatPriceAtom = atom<SeatPrice | null>(null);

/**
 * Цены для фильтра. Пересчитываются при открытии сектора: в секторе — только
 * его свободные цены, на общем плане — всё, что ещё продаётся в зале.
 * Проданное не показываем: чип, после которого все места серые, выглядит
 * как поломка.
 */
export const seatPricesAtoms = atom(async (get): Promise<SeatPrice[]> => {
  const sessionOrder = await get(sessionOrderAtom);
  const orderSchemes = await get(sessionOrderSchemesAtom);
  const selectedSector = get(selectedSectorAtom);

  if (!sessionOrder?.scheme) {
    return [];
  }

  return collectPrices({
    seats: sessionOrder.scheme.seats || [],
    areas: sessionOrder.scheme.areas || [],
    orderItems: orderSchemes.orderItems,
    orderItemsCount: orderSchemes.orderItemsCount,
    sectorId: sessionOrder.scheme.sectors?.length ? selectedSector?.id : null,
  });
});
