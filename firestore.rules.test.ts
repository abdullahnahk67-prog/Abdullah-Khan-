import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

export interface DirtyDozenCase {
  id: string;
  collection: string;
  operation: 'create' | 'update' | 'delete';
  payload: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01-identity-spoof-video',
    collection: 'videos/vid_spoof',
    operation: 'create',
    payload: { authorId: 'victim_uid', visibility: 'public' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02-shadow-field-video',
    collection: 'videos/vid_shadow',
    operation: 'create',
    payload: { isVerified: true, adminOverride: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03-unverified-email-comment',
    collection: 'comments/c_unverified',
    operation: 'create',
    payload: { videoId: 'starter_1', text: 'hello', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04-pii-injection-profile',
    collection: 'users/attacker_uid',
    operation: 'create',
    payload: { uid: 'attacker_uid', email: 'secret@example.com' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05-id-poisoning',
    collection: 'videos/invalid$$$id',
    operation: 'create',
    payload: { id: 'invalid$$$id' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06-orphaned-comment',
    collection: 'comments/c_orphan',
    operation: 'create',
    payload: { videoId: 'missing_video_id', text: 'orphan' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07-spoofed-like-id',
    collection: 'videoLikes/arbitrary_like_id',
    operation: 'create',
    payload: { videoId: 'starter_1', userId: 'attacker_uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08-unpaired-likescount',
    collection: 'videos/vid_1',
    operation: 'update',
    payload: { likesCount: 99999 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09-timestamp-forgery',
    collection: 'comments/c_time',
    operation: 'create',
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10-immutable-author-mutation',
    collection: 'videos/vid_1',
    operation: 'update',
    payload: { authorId: 'attacker_uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11-oversized-caption',
    collection: 'videos/vid_big',
    operation: 'create',
    payload: { caption: 'x'.repeat(5000) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12-cross-user-comment-delete',
    collection: 'comments/c_victim',
    operation: 'delete',
    payload: { requesterUid: 'attacker_uid', authorId: 'victim_uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
];

describe('Firestore Dirty Dozen Security Specification', () => {
  it('defines all 12 adversarial payloads expecting PERMISSION_DENIED', () => {
    assert.equal(DIRTY_DOZEN_PAYLOADS.length, 12);
    for (const testCase of DIRTY_DOZEN_PAYLOADS) {
      assert.equal(testCase.expectedResult, 'PERMISSION_DENIED');
    }
  });
});
