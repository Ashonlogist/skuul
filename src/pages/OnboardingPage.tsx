import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { GraduationCap, ShieldAlert, Sparkles } from 'lucide-react'
import { api } from '../lib/api'
import type { EducationLevel, School } from '../lib/types'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useApiList } from '../hooks/useApiList'
import { ageFromDob } from '../lib/utils'
import { BrandLogo, Button, Input, Label, Select, Textarea, ThemeToggle } from '../components/ui'

export function OnboardingPage() {
  const { user, updateCurrentUser } = useAuth()
  const { success, error: showError } = useToast()
  const navigate = useNavigate()
  const { data: schools } = useApiList<School>('schools', { limit: 100 }, true)

  const [level, setLevel] = useState<EducationLevel>((user?.education_level as EducationLevel) || 'SHS')
  const [schoolId, setSchoolId] = useState(user?.school_id ?? '')
  const [schoolName, setSchoolName] = useState(user?.school_name ?? '')
  const [program, setProgram] = useState(user?.program ?? '')
  const [dob, setDob] = useState(user?.dob ?? '')
  const [guardianName, setGuardianName] = useState(user?.guardian?.name ?? '')
  const [guardianPhone, setGuardianPhone] = useState(user?.guardian?.phone ?? '')
  const [wantsTeacher, setWantsTeacher] = useState(false)
  const [teacherStatement, setTeacherStatement] = useState('')
  const [busy, setBusy] = useState(false)

  const age = ageFromDob(dob)
  const needsGuardian = age !== null && age < 18

  if (!user) {
    return (
      <div className="min-h-screen bg-bg text-ink flex items-center justify-center p-6">
        <div className="skuul-card p-8 text-center max-w-md space-y-4">
          <h1 className="text-xl font-bold">Sign in required</h1>
          <p className="text-sm text-muted">Please sign in before completing your education profile.</p>
          <Link to="/auth"><Button full>Go to sign in</Button></Link>
        </div>
      </div>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (needsGuardian && (!guardianName.trim() || !guardianPhone.trim())) {
      showError('Guardian name and phone are required for learners under 18.')
      return
    }
    setBusy(true)
    const selectedSchool = schools.find((s) => s.id === schoolId)
    const profileRes = await api.saveEducationProfile(user.id, {
      educationLevel: level,
      schoolId: schoolId || null,
      schoolName: selectedSchool?.name || schoolName.trim() || null,
      program: program.trim() || null,
      dob: dob || null,
      guardian: needsGuardian ? { name: guardianName.trim(), phone: guardianPhone.trim() } : undefined,
    })
    if (!profileRes.ok || !profileRes.data) {
      setBusy(false)
      showError(profileRes.error ?? 'Failed to save profile.')
      return
    }

    let updated = profileRes.data
    if (needsGuardian) {
      await api.submitGuardianConsent(user.id, {
        guardianName: guardianName.trim(),
        guardianPhone: guardianPhone.trim(),
      })
    }
    if (wantsTeacher && teacherStatement.trim()) {
      const tvRes = await api.submitTeacherVerification(user.id, {
        statement: teacherStatement.trim(),
        schoolId: schoolId || null,
      })
      if (tvRes.ok && tvRes.data) updated = tvRes.data
    }

    setBusy(false)
    updateCurrentUser(updated)
    success('Profile saved!')
    navigate('/home')
  }

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col">
      <div className="h-16 px-4 sm:px-8 border-b border-line bg-surface flex items-center justify-between">
        <BrandLogo />
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 paper-grid">
        <div className="w-full max-w-xl space-y-5">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 rounded-2xl bg-brand-soft text-brand flex items-center justify-center mx-auto mb-2">
              <GraduationCap className="w-6 h-6" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Set up your profile</h1>
            <p className="text-sm text-muted">
              Tell us where you’re learning so courses, exams, and clubs fit your track.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="skuul-card p-6 sm:p-8 space-y-5">
            <div>
              <Label>Education level</Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['JHS', 'SHS', 'UNIVERSITY', 'OTHER'] as EducationLevel[]).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setLevel(lv)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors ${
                      level === lv
                        ? 'bg-brand text-white border-brand'
                        : 'bg-bg border-line text-ink hover:bg-surface2'
                    }`}
                  >
                    {lv}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="school">School (from directory)</Label>
                <Select
                  id="school"
                  value={schoolId}
                  onChange={(e) => {
                    setSchoolId(e.target.value)
                    const found = schools.find((s) => s.id === e.target.value)
                    if (found) setSchoolName(found.name)
                  }}
                >
                  <option value="">Select or type below</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="schoolName">School name</Label>
                <Input
                  id="schoolName"
                  placeholder="Enter your school name"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="program">Program / Form / Year</Label>
                <Input
                  id="program"
                  placeholder="e.g. General Science, JHS 3, L200"
                  value={program}
                  onChange={(e) => setProgram(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="dob">Date of birth</Label>
                <Input
                  id="dob"
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
              </div>
            </div>

            {needsGuardian && (
              <div className="p-4 rounded-xl bg-gold-soft/70 border border-gold/30 space-y-3">
                <div className="flex items-start gap-2 text-xs text-ink">
                  <ShieldAlert className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                  <span>
                    Because you are under 18, please provide a parent or guardian’s contact details.
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="gname">Guardian name</Label>
                    <Input id="gname" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} required />
                  </div>
                  <div>
                    <Label htmlFor="gphone">Guardian phone</Label>
                    <Input id="gphone" type="tel" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} required />
                  </div>
                </div>
              </div>
            )}

            <div className="border-t border-line pt-4 space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={wantsTeacher}
                  onChange={(e) => setWantsTeacher(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#1a4f8a]"
                />
                <span className="text-sm font-semibold text-ink inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-gold" />
                  I also want to teach and create content
                </span>
              </label>
              {wantsTeacher && (
                <div>
                  <Label htmlFor="tstmt">Short teaching background statement</Label>
                  <Textarea
                    id="tstmt"
                    rows={3}
                    placeholder="Share subjects you teach or tutor…"
                    value={teacherStatement}
                    onChange={(e) => setTeacherStatement(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <Button variant="ghost" type="button" onClick={() => navigate('/home')}>
                Skip for now
              </Button>
              <Button type="submit" loading={busy} size="lg">
                Save & continue
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
