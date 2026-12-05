import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Validates the client-side payload guard matching firestore.rules constraints
 * and verifies that all "Dirty Dozen" adversarial payloads are rejected.
 */
import { isValidUsername, validateTournamentPayload } from './src/utils/tournamentValidation';

const validPayload = () => ({
  id: 'tourney_abc123',
  ownerId: 'user_123',
  ownerUsername: 'panitia_pro',
  editorUids: [],
  editorUsernames: [],
  name: 'Piala Nusantara 2026',
  category: 'Esports',
  matchFormat: 'BO3',
  arenaStyle: 'mpl',
  teamCount: 4,
  bracketSize: 4,
  totalRounds: 2,
  status: 'active' as const,
  isPublic: true,
  teams: ['Garuda', 'Rajawali', 'Elang', 'Harimau'],
  matches: [{ id: 'r1-m1', round: 1, matchIndex: 0 }],
});

test('accepts valid tournament payload matching blueprint bounds', () => {
  assert.equal(validateTournamentPayload(validPayload()).valid, true);
  assert.equal(isValidUsername('azka_esport01'), true);
  assert.equal(isValidUsername('Ab'), false);
  assert.equal(isValidUsername('user$bad'), false);
});

test('rejects Dirty Dozen adversarial payloads', () => {
  // 1. Out of bounds teamCount (< 2)
  assert.equal(validateTournamentPayload({ ...validPayload(), teamCount: 1 }).valid, false);
  // 2. Out of bounds teamCount (> 32)
  assert.equal(validateTournamentPayload({ ...validPayload(), teamCount: 33 }).valid, false);
  // 3. Invalid bracketSize
  assert.equal(validateTournamentPayload({ ...validPayload(), bracketSize: 6 }).valid, false);
  // 4. Unbounded matches (> 31)
  assert.equal(
    validateTournamentPayload({
      ...validPayload(),
      matches: Array.from({ length: 32 }, (_, i) => ({ id: `m-${i}` })),
    }).valid,
    false
  );
  // 5. ID Poisoning (invalid characters)
  assert.equal(validateTournamentPayload({ ...validPayload(), id: 'bad$id!' }).valid, false);
  // 6. ID Poisoning (> 128 chars)
  assert.equal(validateTournamentPayload({ ...validPayload(), id: 'a'.repeat(129) }).valid, false);
  // 7. Unbounded editorUids (> 10)
  assert.equal(
    validateTournamentPayload({
      ...validPayload(),
      editorUids: Array.from({ length: 11 }, (_, i) => `uid_${i}`),
    }).valid,
    false
  );
  // 8. Invalid matchFormat
  assert.equal(validateTournamentPayload({ ...validPayload(), matchFormat: 'BO99' }).valid, false);
  // 9. Oversized tournament name (> 100 chars)
  assert.equal(validateTournamentPayload({ ...validPayload(), name: 'x'.repeat(101) }).valid, false);
  // 10. Empty teams list
  assert.equal(validateTournamentPayload({ ...validPayload(), teams: ['OnlyOne'] }).valid, false);
  // 11. Unsafe javascript: logoUrl
  assert.equal(
    validateTournamentPayload({ ...validPayload(), logoUrl: 'javascript:alert(1)' }).valid,
    false
  );
  // 12. Invalid isPublic type
  assert.equal(
    validateTournamentPayload({ ...validPayload(), isPublic: 'yes' } as unknown as Parameters<
      typeof validateTournamentPayload
    >[0]).valid,
    false
  );
});
