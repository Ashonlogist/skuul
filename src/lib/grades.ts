// Ghanaian grading conventions: WASSCE-style letter grades for JHS/SHS with an
// aggregate (sum of the best 6 subject grade-points, lower is better) and a
// 4.0-scale GPA/CGPA weighted by credit hours for university.
import type { GradeEntry, GpaSummary } from './types'

export function scoreToWasceGrade(score: number): { letter: string; point: number } {
  if (score >= 90) return { letter: 'A1', point: 1 }
  if (score >= 80) return { letter: 'B2', point: 2 }
  if (score >= 70) return { letter: 'B3', point: 3 }
  if (score >= 65) return { letter: 'C4', point: 4 }
  if (score >= 60) return { letter: 'C5', point: 5 }
  if (score >= 55) return { letter: 'C6', point: 6 }
  if (score >= 50) return { letter: 'D7', point: 7 }
  if (score >= 40) return { letter: 'E8', point: 8 }
  return { letter: 'F9', point: 9 }
}

export function scoreToUniGrade(score: number): { letter: string; point: number } {
  if (score >= 90) return { letter: 'A', point: 4.0 }
  if (score >= 80) return { letter: 'B+', point: 3.5 }
  if (score >= 70) return { letter: 'B', point: 3.0 }
  if (score >= 60) return { letter: 'C', point: 2.0 }
  if (score >= 50) return { letter: 'D', point: 1.0 }
  return { letter: 'F', point: 0.0 }
}

export function jhsShsAggregate(grades: GradeEntry[]): number {
  if (!grades.length) return 0
  const points = grades
    .map((g) => scoreToWasceGrade(g.score).point)
    .sort((a, b) => a - b)
    .slice(0, 6)
  return points.reduce((a, b) => a + b, 0)
}

export function universityGpa(grades: GradeEntry[]): { gpa: number; creditHours: number } {
  if (!grades.length) return { gpa: 0, creditHours: 0 }
  const credits = grades.reduce((a, g) => a + (g.creditHours ?? 0), 0)
  if (credits <= 0) return { gpa: 0, creditHours: 0 }
  const weighted = grades.reduce((a, g) => a + scoreToUniGrade(g.score).point * (g.creditHours ?? 0), 0)
  return { gpa: weighted / credits, creditHours: credits }
}

export function gradeForScore(score: number, level: 'JHS' | 'SHS' | 'UNIVERSITY'): string {
  return level === 'UNIVERSITY' ? scoreToUniGrade(score).letter : scoreToWasceGrade(score).letter
}

export function gpaToClass(gpa: number): string {
  if (gpa >= 3.6) return 'First Class'
  if (gpa >= 3.0) return 'Second Class Upper'
  if (gpa >= 2.0) return 'Second Class Lower'
  if (gpa >= 1.0) return 'Third Class'
  return 'Pass'
}

export function formatGpa(gpa: number): string {
  return gpa.toFixed(2)
}

export function computeGpaSummaries(grades: GradeEntry[], years: { yearId: string; termIds: string[] }[]): GpaSummary[] {
  const summaries: GpaSummary[] = []
  let cumulativeCredits = 0
  let cumulativePoints = 0

  for (const year of years) {
    let yearCredits = 0
    let yearPoints = 0
    const yearGrades = grades.filter((g) => g.academicYearId === year.yearId)

    for (const termId of year.termIds) {
      const termGrades = yearGrades.filter((g) => g.termOrSemesterId === termId)
      if (!termGrades.length) continue
      const { gpa, creditHours } = universityGpa(termGrades)
      cumulativeCredits += creditHours
      cumulativePoints += gpa * creditHours
      yearCredits += creditHours
      yearPoints += gpa * creditHours
      summaries.push({
        id: `gpa_sum_${termId}`,
        userId: grades[0]?.userId ?? '',
        academicYearId: year.yearId,
        termOrSemesterId: termId,
        schoolId: grades[0]?.schoolId ?? '',
        gpa,
        creditHoursTaken: creditHours,
        isCumulative: false,
        createdAt: new Date().toISOString(),
      })
    }

    if (yearGrades.length) {
      summaries.push({
        id: `gpa_sum_year_${year.yearId}`,
        userId: grades[0]?.userId ?? '',
        academicYearId: year.yearId,
        schoolId: grades[0]?.schoolId ?? '',
        gpa: yearCredits ? yearPoints / yearCredits : 0,
        creditHoursTaken: yearCredits,
        isCumulative: true,
        createdAt: new Date().toISOString(),
      })
    }
  }

  if (cumulativeCredits) {
    summaries.push({
      id: 'gpa_sum_cumulative',
      userId: grades[0]?.userId ?? '',
      schoolId: grades[0]?.schoolId ?? '',
      gpa: cumulativePoints / cumulativeCredits,
      creditHoursTaken: cumulativeCredits,
      isCumulative: true,
      createdAt: new Date().toISOString(),
    })
  }

  return summaries
}
