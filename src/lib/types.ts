export interface User {
  id: string
  email: string
  email_lower: string
  display_name: string
  role: string
  education_level: string
  school_id?: string
  school_name?: string
  program?: string
  dob?: string
  guardian_consent_status: string
  onboarded: number
  email_verified: number
  locale: string
  avatar_url?: string
  bio?: string
  roles: string[]
  metadata: Record<string, any>
  disabled: number
  created_at: string
  updated_at: string
}

export interface Session {
  authUserId: string
  user: User
}

export interface ID {
  value: string
}
