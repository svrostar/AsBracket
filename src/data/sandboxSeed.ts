import type { Tournament } from '../types/tournament';
import { applyMatchScore, generateBracketMatches } from '../utils/bracketEngine';

export async function createSandboxSeedTournaments(): Promise<Tournament[]> {
  const teams8 = [
    'Garuda Esports',
    'Rajawali Timur',
    'Nusantara Pro',
    'Ksatria Barat',
    'Elang Muda',
    'Bima Sakti',
    'Srikandi Squad',
    'Mandala Putra',
  ];
  const gen8 = generateBracketMatches(teams8);

  // Add realistic match schedules
  const baseDate = new Date(Date.now() + 1000 * 60 * 60 * 3);
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatIsoLocal = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

  const scheduledMatches = gen8.matches.map((m, idx) => {
    const slotTime = new Date(baseDate.getTime() + idx * 60 * 60 * 1000);
    return {
      ...m,
      scheduledAt: formatIsoLocal(slotTime),
    };
  });

  let matches8 = applyMatchScore(scheduledMatches, 'r1-m1', 2, 0);
  matches8 = applyMatchScore(matches8, 'r1-m2', 1, 2);

  return [
    {
      id: 'sandbox_piala_nusantara',
      ownerId: 'sandbox_organizer',
      ownerUsername: 'panitia_sandbox',
      editorUids: [],
      editorUsernames: [],
      name: 'MPL Nusantara Cup 2026',
      category: 'Esports (MLBB)',
      matchFormat: 'BO3',
      arenaStyle: 'mpl',
      eventDate: formatIsoLocal(baseDate),
      teamCount: 8,
      bracketSize: gen8.bracketSize,
      totalRounds: gen8.totalRounds,
      status: 'active',
      isPublic: true,
      teams: gen8.teams,
      matches: matches8,
      updatedAtMs: Date.now() - 1000 * 60 * 15,
    },
  ];
}
