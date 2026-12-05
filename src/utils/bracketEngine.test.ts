import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMatchScore,
  generateBracketMatches,
  getRoundLabel,
  getTournamentOutcome,
  nextPowerOfTwo,
  renameTeamEverywhere,
  updateMatchScheduleAndFormat,
} from './bracketEngine';
import {
  isSafeLogoUrl,
  isValidUsername,
  normalizeUsername,
  validateTournamentPayload,
} from './tournamentValidation';
import { formatScheduleLabel, getFormatDescription } from './logoHelper';

test('nextPowerOfTwo computes bracket sizes for 2..32 teams', () => {
  assert.equal(nextPowerOfTwo(2), 2);
  assert.equal(nextPowerOfTwo(3), 4);
  assert.equal(nextPowerOfTwo(5), 8);
  assert.equal(nextPowerOfTwo(6), 8);
  assert.equal(nextPowerOfTwo(9), 16);
  assert.equal(nextPowerOfTwo(17), 32);
  assert.equal(nextPowerOfTwo(32), 32);
});

test('generates 6-team bracket with 2 auto-advanced BYE matches and valid total matches', () => {
  const teams = ['Tim 1', 'Tim 2', 'Tim 3', 'Tim 4', 'Tim 5', 'Tim 6'];
  const { bracketSize, totalRounds, matches } = generateBracketMatches(teams);
  assert.equal(bracketSize, 8);
  assert.equal(totalRounds, 3);
  assert.equal(matches.length, 7);

  const r1 = matches.filter((m) => m.round === 1);
  const byeMatches = r1.filter((m) => m.status === 'completed');
  assert.equal(byeMatches.length, 2);

  // Top 2 seeds should already be in Semifinals (round 2)
  const r2 = matches.filter((m) => m.round === 2);
  const seededInR2 = r2.flatMap((m) => [m.teamA?.name, m.teamB?.name]).filter(Boolean);
  assert.equal(seededInR2.includes('Tim 1'), true);
  assert.equal(seededInR2.includes('Tim 2'), true);
});

test('generates 32-team bracket with 31 matches across 5 rounds', () => {
  const teams = Array.from({ length: 32 }, (_, i) => `Skuad ${i + 1}`);
  const { bracketSize, totalRounds, matches } = generateBracketMatches(teams);
  assert.equal(bracketSize, 32);
  assert.equal(totalRounds, 5);
  assert.equal(matches.length, 31);
  assert.equal(getRoundLabel(1, 5), '32 Besar');
  assert.equal(getRoundLabel(5, 5), 'Final');
});

test('automatically advances winner, cascades downstream edits, and crowns champion', () => {
  const { matches: initial, totalRounds } = generateBracketMatches(['Alpha', 'Beta', 'Gamma', 'Delta']);

  // Complete Semifinal 1: Alpha vs Delta -> Alpha wins 3-1
  let matches = applyMatchScore(initial, 'r1-m1', 3, 1);
  let finalMatch = matches.find((m) => m.id === 'r2-m1')!;
  assert.equal(finalMatch.teamA?.name, 'Alpha');

  // Complete Semifinal 2: Beta vs Gamma -> Beta wins 2-0
  matches = applyMatchScore(matches, 'r1-m2', 2, 0);
  finalMatch = matches.find((m) => m.id === 'r2-m1')!;
  assert.equal(finalMatch.teamB?.name, 'Beta');

  // Complete Final: Alpha vs Beta -> Beta wins 2-1
  matches = applyMatchScore(matches, 'r2-m1', 1, 2);
  let outcome = getTournamentOutcome(matches, totalRounds);
  assert.equal(outcome.status, 'completed');
  assert.equal(outcome.championName, 'Beta');

  // Organizer edits Semifinal 1 score so Delta wins instead (1-4) -> Final resets with Delta in teamA
  matches = applyMatchScore(matches, 'r1-m1', 1, 4);
  finalMatch = matches.find((m) => m.id === 'r2-m1')!;
  assert.equal(finalMatch.teamA?.name, 'Delta');
  assert.equal(finalMatch.teamB?.name, 'Beta');
  assert.equal(finalMatch.status, 'pending');
  assert.equal(finalMatch.winnerSlot, null);

  outcome = getTournamentOutcome(matches, totalRounds);
  assert.equal(outcome.status, 'active');
});

test('renaming a team updates both roster and advanced bracket slots', () => {
  const teams = ['Tim 1', 'Tim 2', 'Tim 3', 'Tim 4'];
  const { matches: initial } = generateBracketMatches(teams);
  const progressed = applyMatchScore(initial, 'r1-m1', 2, 0);

  const renamed = renameTeamEverywhere(teams, progressed, 0, 'Garuda Nusantara');
  assert.equal(renamed.teams[0], 'Garuda Nusantara');
  const r1 = renamed.matches.find((m) => m.id === 'r1-m1')!;
  const r2 = renamed.matches.find((m) => m.id === 'r2-m1')!;
  assert.equal(r1.teamA?.name, 'Garuda Nusantara');
  assert.equal(r2.teamA?.name, 'Garuda Nusantara');
});

test('updates match schedule and BO format override cleanly', () => {
  const { matches } = generateBracketMatches(['Alpha', 'Beta']);
  const updated = updateMatchScheduleAndFormat(matches, 'r1-m1', '2026-08-20T19:30', 'BO5');
  const target = updated.find((m) => m.id === 'r1-m1')!;
  assert.equal(target.scheduledAt, '2026-08-20T19:30');
  assert.equal(target.matchFormat, 'BO5');
});

test('validates unique username rules, safe logo URLs, and tournament payload', () => {
  assert.equal(normalizeUsername(' @Raka_Esports '), 'raka_esports');
  assert.equal(isValidUsername('raka_esports'), true);
  assert.equal(isValidUsername('ab'), false);
  assert.equal(isValidUsername('bad-name!'), false);

  assert.equal(isSafeLogoUrl('https://example.com/logo.png'), true);
  assert.equal(isSafeLogoUrl('data:image/webp;base64,UklGRh4AAABXRUJQVlA4'), true);
  assert.equal(isSafeLogoUrl('javascript:alert(1)'), false);

  const { matches, bracketSize, totalRounds } = generateBracketMatches(['RRQ', 'ONIC', 'EVOS', 'TLID']);
  const validation = validateTournamentPayload({
    id: 'mpl-cup-1',
    ownerId: 'uid_owner_1',
    ownerUsername: 'raka_esports',
    editorUids: ['uid_collab_1'],
    editorUsernames: ['panitia_2'],
    name: 'MPL Cup',
    category: 'Esports / Mobile Legends',
    matchFormat: 'BO3',
    arenaStyle: 'mpl',
    eventDate: '2026-08-20',
    teamCount: 4,
    bracketSize,
    totalRounds,
    status: 'active',
    isPublic: true,
    teams: ['RRQ', 'ONIC', 'EVOS', 'TLID'],
    matches,
  });
  assert.equal(validation.valid, true);
});

test('formats match schedule timestamps and BO labels', () => {
  const label = formatScheduleLabel('2026-08-20T19:30');
  assert.equal(typeof label, 'string');
  assert.equal(label!.includes('19'), true);
  assert.equal(getFormatDescription('BO3'), 'Best of 3 (Maks. 3x Main)');
  assert.equal(getFormatDescription('BO5'), 'Best of 5 (Maks. 5x Main)');
});
