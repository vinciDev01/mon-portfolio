import {
  RESUME_CV_DEFAUT,
  RESUME_CV_MAX,
  RESUME_CV_MIN,
  resumesTropLongs,
  MISSIONS_CV_DEFAUT,
  MISSIONS_CV_MAX,
  MISSIONS_CV_MIN,
  missionsTropLongues,
} from './limite-resume';

describe('la limite de la description pour le CV', () => {
  it('a des bornes coherentes, 300 par defaut', () => {
    expect(RESUME_CV_DEFAUT).toBe(300);
    expect(RESUME_CV_MIN).toBeLessThan(RESUME_CV_DEFAUT);
    expect(RESUME_CV_MAX).toBeGreaterThan(RESUME_CV_DEFAUT);
  });

  it('signale chaque langue qui depasse la limite reglee', () => {
    const dto = { cvSummary: 'x'.repeat(150), cvSummaryEn: 'y'.repeat(100) };
    expect(resumesTropLongs(dto, 150)).toEqual([]);
    expect(resumesTropLongs(dto, 120)).toEqual(['cvSummary']);
    expect(resumesTropLongs(dto, 80)).toEqual(['cvSummary', 'cvSummaryEn']);
  });

  it('ne compte ni les espaces autour, ni un champ absent ou vide', () => {
    expect(
      resumesTropLongs({ cvSummary: `  ${'x'.repeat(10)}  ` }, 10),
    ).toEqual([]);
    expect(resumesTropLongs({}, 10)).toEqual([]);
    expect(resumesTropLongs({ cvSummary: null, cvSummaryEn: '' }, 10)).toEqual(
      [],
    );
  });
});

describe('la limite des missions', () => {
  it('a des bornes coherentes, 3000 par defaut', () => {
    expect(MISSIONS_CV_DEFAUT).toBe(3000);
    expect(MISSIONS_CV_MIN).toBeLessThan(MISSIONS_CV_DEFAUT);
    expect(MISSIONS_CV_MAX).toBeGreaterThan(MISSIONS_CV_DEFAUT);
  });

  it('signale chaque langue qui depasse la limite reglee', () => {
    const dto = { missions: 'a\n'.repeat(100), missionsEn: 'b'.repeat(50) };
    expect(missionsTropLongues(dto, 200)).toEqual([]);
    expect(missionsTropLongues(dto, 100)).toEqual(['missions']);
    expect(missionsTropLongues(dto, 10)).toEqual(['missions', 'missionsEn']);
    expect(missionsTropLongues({ missions: null }, 10)).toEqual([]);
  });
});
