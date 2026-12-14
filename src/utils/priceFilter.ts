import type {Area, SeatScheme} from '@atoms/session/session.types';

/**
 * Фильтр цен на схеме с секторами.
 *
 * Зал с секторами показывается в два шага: сначала план секторов, потом
 * места выбранного сектора. Фильтр по цене должен работать на обоих:
 * на плане — подсвечивать сектора, где есть свободные места этой цены, а в
 * секторе — предлагать только его цены. Раньше чипы знали только цены всего
 * зала (вместе с проданными), а сектора на выбор цены не реагировали вовсе.
 */

export type PriceOption = {color: string; price: number};

/** Ключ места в списке заказанных — тот же, что собирает `sessionOrderSchemesAtom`. */
export const seatOrderKey = (
  seat: Pick<SeatScheme, 'schemeSectorId' | 'htmlId'>,
): string =>
  seat.schemeSectorId ? `${seat.schemeSectorId}-${seat.htmlId}` : seat.htmlId;

export const isSeatFree = (
  seat: Pick<SeatScheme, 'schemeSectorId' | 'htmlId'>,
  orderItems: ReadonlyMap<string, unknown>,
): boolean => !orderItems.has(seatOrderKey(seat));

/** Зона без лимита продаётся всегда; с лимитом — пока он не выбран. */
export const isAreaFree = (
  area: Pick<Area, 'quantity'>,
  soldCount: number,
): boolean => area.quantity === null || area.quantity - soldCount > 0;

type CollectPricesArgs = {
  seats: SeatScheme[];
  areas: Area[];
  orderItems: ReadonlyMap<string, unknown>;
  orderItemsCount: ReadonlyMap<string, number>;
  /** Открытый сектор (`Sector.id`) — тогда только его места. */
  sectorId?: number | null;
};

/**
 * Цены для чипов фильтра: только то, что ещё можно купить.
 *
 * Без сектора — свободные зоны и свободные места всего зала. В открытом
 * секторе — только свободные места этого сектора: цена, которой в нём нет,
 * после выбора просто погасила бы все места.
 *
 * Цвет — это цена: одинаковым цветом не бывает разных цен, поэтому
 * повторы отсекаем по цвету.
 */
export const collectPrices = ({
  seats,
  areas,
  orderItems,
  orderItemsCount,
  sectorId,
}: CollectPricesArgs): PriceOption[] => {
  const byColor = new Map<string, PriceOption>();

  const add = (color: string, price: number) => {
    if (color && !byColor.has(color)) {
      byColor.set(color, {color, price});
    }
  };

  if (!sectorId) {
    areas.forEach(area => {
      const sold = orderItemsCount.get(area.schemeArea?.htmlId) || 0;

      if (isAreaFree(area, sold)) {
        add(area.color, area.price);
      }
    });
  }

  seats.forEach(seat => {
    if (sectorId && seat.schemeSectorId !== sectorId) {
      return;
    }

    if (isSeatFree(seat, orderItems)) {
      add(seat.color, seat.price);
    }
  });

  return Array.from(byColor.values()).sort((a, b) => a.price - b.price);
};

/**
 * Как показать сектор на плане:
 * - `disabled` — свободных мест нет совсем, сектор не открывается;
 * - `dimmed` — места есть, но не выбранной цены: сектор приглушён, но
 *   открыть его можно — человек мог передумать с ценой;
 * - `default` — есть свободные места (выбранной цены, если она выбрана).
 */
export type SectorFilterState = 'default' | 'dimmed' | 'disabled';

export const sectorFilterState = (
  seatsInSector: SeatScheme[],
  orderItems: ReadonlyMap<string, unknown>,
  selectedColor: string | null | undefined,
): SectorFilterState => {
  const free = seatsInSector.filter(seat => isSeatFree(seat, orderItems));

  if (!free.length) {
    return 'disabled';
  }

  if (selectedColor && !free.some(seat => seat.color === selectedColor)) {
    return 'dimmed';
  }

  return 'default';
};

/** Насколько гаснет сектор без выбранной цены. */
export const DIMMED_SECTOR_OPACITY = '0.3';
