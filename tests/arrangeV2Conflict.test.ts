import test from 'node:test';
import assert from 'node:assert/strict';
import { bundle, fixture } from './helpers/arrangeV2Fixture.ts';

const op = (id: string, changes: Record<string, unknown>, extra: any = {}) => ({
  schema: 2, epoch: 'fixture-epoch', id, clock: 1,
  parents: [], expected: Object.fromEntries(Object.keys(changes).map(key => [key, ''])),
  changes, ...extra,
});
const write = (m: any, x: any, value: any) =>
  x.put(`${m.V2_ROOT}/ops/${value.id}.md`, m.encodeV2(m.operation(value)));

test('GVKit settings and ordering use last-operation-wins; no settings conflict confirmation', async t => {
  const m = await bundle();
  try {
    await t.test('same setting changed from two devices: later operation wins, all operations remain preserved', () => {
      const base = { schema: 2, epoch: 'fixture-epoch', state: m.defaultArrangeState(), legacy: '' };
      const earlier = op('018f0000-0000-7000-8000-000000000001', { listFontSize: 14 });
      const later = op('018f0000-0001-7000-8000-000000000002', { listFontSize: 21 });
      const independent = op('018f0000-0002-7000-8000-000000000003', { keyboardGap: 12 });
      const first = m.project(base, [earlier, later, independent]);
      const shuffled = m.project(base, [independent, later, earlier]);
      assert.equal(first.state.listFontSize, 21);
      assert.equal(first.state.keyboardGap, 12);
      assert.equal(first.applied.size, 3);
      assert.equal(first.pending.size, 0);
      assert.equal(first.conflicts.size, 0);
      assert.deepEqual(shuffled.state, first.state);
      assert.equal(shuffled.pending.size, 0);
    });

    await t.test('daily goal, timezone and reward settings also use last operation without blocking item completion', async () => {
      const x = fixture(m, { dailyGoal: null });
      x.item('healthy');
      write(m, x, op('018f0000-0010-7000-8000-000000000010', { timezone: 'Asia/Shanghai' }));
      write(m, x, op('018f0000-0011-7000-8000-000000000011', { timezone: 'UTC' }));
      write(m, x, op('018f0000-0012-7000-8000-000000000012', { rewardsEnabledAt: null }));
      write(m, x, op('018f0000-0013-7000-8000-000000000013', { rewardsEnabledAt: '2026-12-01T00:00:00Z' }));
      write(m, x, op('018f0000-0014-7000-8000-000000000014', { dailyGoal: { day: '2026-12-03', id: 'healthy' } }));
      write(m, x, op('018f0000-0015-7000-8000-000000000015', { dailyGoal: { day: '2026-12-03', id: null } }));
      const s = x.store(); await s.load();
      assert.equal(s.state.timezone, 'UTC');
      assert.equal(s.state.rewardsEnabledAt, '2026-12-01T00:00:00Z');
      assert.equal(s.state.dailyGoal?.id, null);
      assert.equal(s.v2.projection?.pending.size, 0);
      assert.equal(await s.complete('healthy', true), true);
      assert.ok(s.items.find((item: any) => item.id === 'healthy')?.completedAt);
    });

    await t.test('global order is replayed by UUIDv7 creation time, regardless of stale Lamport clock', () => {
      const base = { schema: 2, epoch: 'e', state: { ...m.defaultArrangeState(), order: ['a', 'p', 'b'] }, legacy: '' };
      const earlier = op('018f0000-0020-7000-8000-000000000020', {}, {
        clock: 194, expected: { order: '' }, order: { kind: 'move', ids: ['b'], pins: ['p'] },
      });
      const later = op('018f0000-0021-7000-8000-000000000021', {}, {
        clock: 190, expected: { order: '' }, order: { kind: 'move', ids: ['a'], pins: ['p'] },
      });
      const result = m.project(base, [later, earlier]);
      assert.equal(result.pending.size, 0);
      assert.equal(result.conflicts.size, 0);
      assert.deepEqual(result.state.order, ['a', 'p', 'b']);
    });

    await t.test('legacy whole child-order snapshots merge only the parents each snapshot actually changed', () => {
      const base = { schema: 2, epoch: 'fixture-epoch', state: { ...m.defaultArrangeState(), order: ['a','b','c','d'],
        childOrders: { p1: ['a','b'], p2: ['c','d'] } }, legacy: '' };
      const first = op('018f0000-0030-7000-8000-000000000030', { childOrders: { p1: ['b','a'], p2: ['c','d'] } }, {
        expected: { childOrders: '' },
      });
      const second = op('018f0000-0031-7000-8000-000000000031', { childOrders: { p1: ['a','b'], p2: ['d','c'] } }, {
        expected: { childOrders: '' },
      });
      const result = m.project(base, [second, first]);
      assert.deepEqual(result.state.childOrders, { p1: ['b','a'], p2: ['d','c'] });
      assert.equal(result.pending.size, 0);
    });

    await t.test('same business-day rollover duplicates cannot override the valid rollover or later manual move', () => {
      const epoch = 'fixture-epoch';
      const goal = '01a234eb-5c29-76d0-9097-947f6eac70a7';
      const priorReminder = `business:${epoch}:reminder:2026-12-02`;
      const rollover = `business:${epoch}:rollover:2026-12-03`;
      const reminder = `business:${epoch}:reminder:2026-12-03`;
      const orderBase = '01a23677-325f-7563-9291-c50aa32e7dc4';
      const orderBeforeTop = '01a23677-4217-73e2-8436-3bf1934d47e4';
      const top = '01a236df-a663-776f-8198-7abc3d64b16f';
      const goalId = '01a21a93-964b-7268-ae2b-2cae0e567f58';
      const movedId = '01a2395c-66f5-75aa-a796-49c91ecb7589';
      const base = { schema: 2, epoch, state: { ...m.defaultArrangeState(),
        order: [top, goalId, 'r1', 'r2', movedId, 'x'],
        dailyGoal: { day: '2026-12-02', id: goalId },
        specialReminderDay: '2026-12-02' }, legacy: '' };
      const operations = [
        m.operation(op('01a234ea-fb1e-722d-963c-e77fbacdbfda', { specialReminderDay: '2026-12-02' }, {
          expected: { specialReminderDay: '', dailyGoal: '' },
          automatic: { kind: 'reminder', day: '2026-12-02' },
        })),
        m.operation(op(goal, { dailyGoal: { day: '2026-12-02', id: goalId } })),
        m.operation(op(orderBase, {}, { expected: { order: '' }, order: { kind: 'move', ids: ['x'], pins: [] } })),
        m.operation(op(orderBeforeTop, {}, { clock: 189, parents: [orderBase], expected: { order: orderBase },
          order: { kind: 'move', ids: ['r1'], pins: [] } })),
        m.operation(op(top, {}, { clock: 190, parents: [orderBeforeTop], expected: { order: orderBeforeTop },
          order: { kind: 'top', ids: [top], pins: [] } })),
        m.operation(op('01a2377c-49d9-72ed-b745-c1084ebda4ed', {
          dailyGoal: { day: '2026-12-03', id: null, returnedId: goalId },
        }, { clock: 191, parents: [goal, top], expected: { dailyGoal: goal, order: top },
          order: { kind: 'front', ids: [goalId], pins: [] }, automatic: { kind: 'rollover', day: '2026-12-03' } })),
        m.operation(op('01a23951-a2d2-73de-96f3-0844c6184000', { specialReminderDay: '2026-12-03' }, {
          clock: 192, parents: [priorReminder, rollover],
          expected: { specialReminderDay: priorReminder, dailyGoal: rollover, order: rollover },
          order: { kind: 'top', ids: ['r1','r2'], pins: [top] },
          automatic: { kind: 'reminder', day: '2026-12-03' },
        })),
        m.operation(op(movedId, {}, { clock: 194, parents: [reminder], expected: { order: reminder },
          order: { kind: 'move', ids: [movedId], pins: [top] } })),
        m.operation(op('01a2395d-2307-70dd-9681-9a289413be5e', {
          dailyGoal: { day: '2026-12-03', id: null, returnedId: goalId },
        }, { clock: 190, parents: [goal, orderBeforeTop], expected: { dailyGoal: goal, order: orderBeforeTop },
          order: { kind: 'front', ids: [goalId], pins: [] }, automatic: { kind: 'rollover', day: '2026-12-03' } })),
        m.operation(op('01a2395d-2314-71de-aa00-a32fed4dfcea', { specialReminderDay: '2026-12-03' }, {
          clock: 191, parents: [priorReminder, rollover],
          expected: { specialReminderDay: priorReminder, dailyGoal: rollover, order: rollover },
          order: { kind: 'top', ids: ['r1','r2'], pins: [goalId] },
          automatic: { kind: 'reminder', day: '2026-12-03' },
        })),
      ];
      const result = m.project(base, operations);
      assert.equal(result.state.dailyGoal?.returnedId, goalId);
      assert.equal(result.state.specialReminderDay, '2026-12-03');
      assert.equal(result.state.order[0], movedId);
      assert.equal(result.pending.size, 0);
      assert.equal(result.conflicts.size, 0);
      assert.equal(result.deferred.size, 0);
    });

    await t.test('order operations merge without blocking pinning, completion or creation', async () => {
      const x = fixture(m, { dailyGoal: null });
      x.item('parent'); x.item('child', { parent: 'parent' });
      write(m, x, op('018f0000-0040-7000-8000-000000000040', {}, {
        expected: { order: '' }, order: { kind: 'move', ids: ['child'], pins: [] },
      }));
      write(m, x, op('018f0000-0041-7000-8000-000000000041', {}, {
        expected: { order: '' }, order: { kind: 'move', ids: ['parent'], pins: [] },
      }));
      const s = x.store(); await s.load();
      assert.equal(s.v2.projection?.pending.size, 0);
      await s.togglePin('child');
      assert.equal(s.items.find((item: any) => item.id === 'child')?.pinned, true);
      assert.equal(await s.complete('child', true), true);
      const created = await s.create('配置不可用时仍可新建', 'parent');
      assert.ok(x.entries.has(`安排/待执行/${created}.md`));
      assert.equal(s.items.find((item: any) => item.id === created)?.parent, 'parent');
    });
  } finally { await m.close(); delete (globalThis as any).window; }
});
