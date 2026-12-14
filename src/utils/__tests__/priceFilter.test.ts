import type {Area, SeatScheme} from '@atoms/session/session.types';

import {collectPrices, sectorFilterState} from '../priceFilter';

const seat = (
  id: number,
  sector: number | null,
  color: string,
  price: number,
): SeatScheme =>
  ({id, htmlId: `seat_${id}`, schemeSectorId: sector, color, price}) as SeatScheme;

const area = (htmlId: string, color: string, price: number, quantity: number | null): Area =>
  ({id: 1, color, price, quantity, schemeArea: {htmlId, id: 1, title: htmlId}}) as Area;

const BLUE = '#00f';
const PINK = '#f0f';
const OLIVE = '#880';

const seats = [
  seat(1, 10, BLUE, 20000),
  seat(2, 10, BLUE, 20000),
  seat(3, 11, OLIVE, 25000),
  seat(4, 11, OLIVE, 25000),
];
const areas = [area('area_1', PINK, 25000, 100), area('area_2', '#a52', 25000, 2)];

describe('collectPrices', () => {
  it('на плане — свободные зоны и места всего зала, по возрастанию цены', () => {
    const prices = collectPrices({
      seats,
      areas,
      orderItems: new Map(),
      orderItemsCount: new Map([['area_2', 2]]),
    });

    expect(prices).toEqual([
      {color: BLUE, price: 20000},
      {color: PINK, price: 25000},
      {color: OLIVE, price: 25000},
    ]);
  });

  it('в секторе — только его свободные места, без зон', () => {
    expect(
      collectPrices({
        seats,
        areas,
        orderItems: new Map(),
        orderItemsCount: new Map(),
        sectorId: 11,
      }),
    ).toEqual([{color: OLIVE, price: 25000}]);
  });

  it('проданные места цену не дают', () => {
    expect(
      collectPrices({
        seats,
        areas: [],
        orderItems: new Map([
          ['10-seat_1', {}],
          ['10-seat_2', {}],
        ]),
        orderItemsCount: new Map(),
      }),
    ).toEqual([{color: OLIVE, price: 25000}]);
  });
});

describe('sectorFilterState', () => {
  const sector10 = seats.filter(item => item.schemeSectorId === 10);

  it('без фильтра сектор со свободными местами открыт', () => {
    expect(sectorFilterState(sector10, new Map(), null)).toBe('default');
  });

  it('нет мест выбранной цены — сектор приглушён, но не закрыт', () => {
    expect(sectorFilterState(sector10, new Map(), OLIVE)).toBe('dimmed');
    expect(sectorFilterState(sector10, new Map(), BLUE)).toBe('default');
  });

  it('всё продано — сектор закрыт при любом фильтре', () => {
    const sold = new Map([
      ['10-seat_1', {}],
      ['10-seat_2', {}],
    ]);

    expect(sectorFilterState(sector10, sold, null)).toBe('disabled');
    expect(sectorFilterState(sector10, sold, BLUE)).toBe('disabled');
  });

  it('свободное место выбранной цены продано — сектор приглушён', () => {
    expect(
      sectorFilterState(
        [...sector10, seat(5, 10, OLIVE, 25000)],
        new Map([['10-seat_5', {}]]),
        OLIVE,
      ),
    ).toBe('dimmed');
  });
});
