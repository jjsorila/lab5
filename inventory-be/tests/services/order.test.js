import { describe, expect, it, vi } from 'vitest';
import { saveOrder } from '../../src/models/Order.js';

describe('order persistence', () => {
  const key = crypto.randomUUID();
  const body = { sku: 'GAME-GTA6', product: 'GTA 6', supplier: 'Vanguard Wholesale', quantity: 2 };
  it.each([['invalid',body],[key,null],[key,{ ...body, sku: '' }],[key,{ ...body, quantity: 0 }],[key,{ ...body, quantity: 1.5 }]])('rejects invalid keys or payloads', async (input, payload) => {
    const Order = { findOrCreate: vi.fn() };
    await expect(saveOrder(Order, input, payload)).rejects.toMatchObject({ status: 400 });
    expect(Order.findOrCreate).not.toHaveBeenCalled();
  });
  it.each([true,false])('returns the database result for creation or replay', async created => {
    const order = { ...body, id: 1, status: 'PENDING' };
    const Order = { findOrCreate: vi.fn(async () => [order, created]) };
    await expect(saveOrder(Order, key, { ...body, status: 'RECEIVED' })).resolves.toEqual({ order, created });
    expect(Order.findOrCreate).toHaveBeenCalledWith({ where: { idempotencyKey: key }, defaults: body });
  });
  it('rejects conflicting reuse', async () => {
    await expect(saveOrder({ findOrCreate: async () => [body, false] }, key, { ...body, quantity: 3 })).rejects.toMatchObject({ status: 409 });
  });
});
