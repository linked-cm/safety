import { InMemoryDataset } from '@_linked/core/memory/InMemoryDataset';
import { LinkedStorage } from '@_linked/core/utils/LinkedStorage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createBlock,
  createReport,
  createRestriction,
  hasActiveRestriction,
  liftRestriction,
  listActiveRestrictions,
  listSafetyReports,
  listViewerSafety,
  muteContentLabel,
  muteSubject,
  updateReportStatus,
} from '../src/core.js';
import { migrateLegacySafetySnapshot } from '../src/migration.js';

// Core's own store and writer, so a value the writer refuses fails here.
const viewer = 'urn:test:viewer';
const other = 'urn:test:other';
const now = '2026-10-06T00:00:00.000Z';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) });
  LinkedStorage.setDefaultDataset(new InMemoryDataset());
});
afterEach(() => vi.useRealTimers());

describe('writes and reads through a store', () => {
  it('stores blocks and mutes and returns ISO dates', async () => {
    const blockId = await createBlock(viewer, other);
    const muteId = await muteSubject(viewer, other, { days: 1 });
    const labelId = await muteContentLabel(viewer, 'distressing');

    const mine = await listViewerSafety(viewer);
    expect(mine.blocks).toEqual([
      { id: blockId, subjectId: other, createdAt: now },
    ]);
    expect(mine.mutes).toEqual([
      {
        id: muteId,
        subjectId: other,
        createdAt: now,
        until: '2026-10-07T00:00:00.000Z',
      },
    ]);
    expect(mine.contentMutes).toEqual([
      { id: labelId, label: 'distressing', createdAt: now },
    ]);
  });

  it('stores reports, lists them newest first and resolves one', async () => {
    const report = (targetId: string) =>
      createReport({
        reporterId: viewer,
        targetId,
        targetKind: 'message',
        reason: 'spam',
      });
    // Tuesday, Wednesday, Friday: weekday names would sort differently.
    const tuesday = await report('urn:test:1');
    vi.setSystemTime(new Date('2026-10-07T00:00:00.000Z'));
    const wednesday = await report('urn:test:2');
    vi.setSystemTime(new Date('2026-10-09T00:00:00.000Z'));
    const friday = await report('urn:test:3');

    expect((await listSafetyReports()).map(({ id }) => id)).toEqual([
      friday,
      wednesday,
      tuesday,
    ]);

    await updateReportStatus({
      reportId: friday,
      status: 'dismissed',
      resolvedById: other,
    });
    expect(await listSafetyReports({ statuses: ['dismissed'] })).toEqual([
      expect.objectContaining({
        id: friday,
        resolvedById: other,
        resolvedAt: '2026-10-09T00:00:00.000Z',
      }),
    ]);
  });

  it('stores a restriction and lifts it', async () => {
    const id = await createRestriction({
      subjectId: other,
      scope: 'account',
      reason: 'childSafety',
      source: 'automatedScan',
      expiresAt: new Date('2026-10-08T00:00:00.000Z'),
    });
    expect(await listActiveRestrictions(other)).toEqual([
      expect.objectContaining({
        id,
        createdAt: now,
        expiresAt: '2026-10-08T00:00:00.000Z',
      }),
    ]);
    await liftRestriction(id, viewer);
    expect(await hasActiveRestriction(other)).toBe(false);
  });

  it('migrates legacy rows once, dated or not', async () => {
    const legacy = {
      reports: [
        { reportedBy: viewer, target: 'urn:test:1', targetKind: 'message', reasonCode: 'spam', createdAt: '2026-01-01T00:00:00Z', reportStatus: 'dismissed', resolvedAt: '2026-01-02T00:00:00Z' },
        { reportedBy: viewer, target: 'urn:test:2', targetKind: 'message', reasonCode: 'spam' },
      ],
      blocks: [{ blockedBy: viewer, blocked: other, createdAt: '2026-01-01T00:00:00Z' }],
      mutes: [{ mutedBy: viewer, muted: other, createdAt: '2026-01-01T00:00:00Z', until: '2027-01-01T00:00:00Z' }],
      contentMutes: [{ mutedBy: viewer, label: 'distressing' }],
    };
    expect(await migrateLegacySafetySnapshot(legacy)).toEqual({
      reports: 2, blocks: 1, mutes: 1, contentMutes: 1, skipped: 0,
    });
    expect(await migrateLegacySafetySnapshot(legacy)).toEqual({
      reports: 0, blocks: 0, mutes: 0, contentMutes: 0, skipped: 5,
    });
  });
});
