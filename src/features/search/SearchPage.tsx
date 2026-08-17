import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData, useUserMap } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Input, Card, Avatar, Icon, SegmentedControl } from '../../components/ui'
import { api } from '../../lib/useData'
import { providerKind } from '../../lib/providers/local'

type SearchTab = 'all' | 'courses' | 'reels' | 'users'

export function SearchPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const userMap = useUserMap()
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<SearchTab>('all')

  const { data: courses } = useApiData(() => api.listCourses({}), [])
  const { data: reels } = useApiData(() => api.getFeed(user?.id ?? '', {}), [user?.id])
  const { data: users } = useApiData(() => api.listAllUsers(), [])

  const q = query.toLowerCase().trim()

  const filteredCourses = useMemo(() => {
    if (!q) return courses ?? []
    return (courses ?? []).filter((c) =>
      c.title.toLowerCase().includes(q) || c.subject.toLowerCase().includes(q)
    )
  }, [courses, q])

  const filteredReels = useMemo(() => {
    if (!q) return reels ?? []
    return (reels ?? []).filter((r) =>
      r.title.toLowerCase().includes(q) || (r.subject ?? '').toLowerCase().includes(q)
    )
  }, [reels, q])

  const filteredUsers = useMemo(() => {
    if (!q) return []
    return (users ?? []).filter((u) =>
      u.displayName.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)
    ).slice(0, 20)
  }, [users, q])

  const tabs: { value: SearchTab; label: string }[] = [
    { value: 'all', label: t('common.search', 'All') },
    { value: 'courses', label: t('nav.courses') },
    { value: 'reels', label: t('nav.reels') },
    { value: 'users', label: 'Users' },
  ]

  return (
    <div className="page animate-fade-in">
      <h2 className="page-title" style={{ marginBottom: 16 }}>{t('common.search', 'Search')}</h2>

      <Input
        icon="search"
        placeholder="Search courses, reels, people..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoFocus
      />

      <div style={{ marginTop: 12, marginBottom: 16 }}>
        <SegmentedControl options={tabs} value={tab} onChange={setTab} />
      </div>

      {!q && (
        <div className="empty-state">
          <span className="empty-icon"><Icon name="search" size={34} /></span>
          <h3>Search Skuul</h3>
          <p>Find courses, reels, and fellow skuuldents</p>
        </div>
      )}

      {q && tab === 'all' && (
        <div className="stack">
          {filteredCourses.length > 0 && (
            <>
              <div className="section-title">{t('nav.courses')} ({filteredCourses.length})</div>
              {filteredCourses.slice(0, 3).map((c) => (
                <Link key={c.id} to={`/courses/${c.id}`} style={{ textDecoration: 'none' }}>
                  <Card className="card-row" style={{ marginBottom: 8 }}>
                    <span className="module-icon"><Icon name="courses" size={20} /></span>
                    <div className="card-body">
                      <div className="card-title">{c.title}</div>
                      <div className="card-sub">{c.subject} · {c.educationLevel}</div>
                    </div>
                  </Card>
                </Link>
              ))}
            </>
          )}

          {filteredReels.length > 0 && (
            <>
              <div className="section-title">{t('nav.reels')} ({filteredReels.length})</div>
              {filteredReels.slice(0, 3).map((r) => (
                <Link key={r.id} to="/reels" style={{ textDecoration: 'none' }}>
                  <Card className="card-row" style={{ marginBottom: 8 }}>
                    <span className="module-icon" style={{ background: 'var(--accent-light)', color: 'var(--accent)' }}><Icon name="reels" size={20} /></span>
                    <div className="card-body">
                      <div className="card-title">{r.title}</div>
                      <div className="card-sub">{r.subject}</div>
                    </div>
                  </Card>
                </Link>
              ))}
            </>
          )}

          {filteredUsers.length > 0 && (
            <>
              <div className="section-title">Users ({filteredUsers.length})</div>
              {filteredUsers.slice(0, 5).map((u) => (
                <Card key={u.id} className="card-row" style={{ marginBottom: 8 }}>
                  <Avatar name={u.displayName} url={u.avatarUrl} size={36} />
                  <div className="card-body">
                    <div className="card-title">{u.displayName}</div>
                    <div className="card-sub">{u.educationLevel} · {u.schoolName ?? 'Independent'}</div>
                  </div>
                </Card>
              ))}
            </>
          )}

          {filteredCourses.length === 0 && filteredReels.length === 0 && filteredUsers.length === 0 && (
            <div className="empty-state">
              <span className="empty-icon"><Icon name="search" size={34} /></span>
              <h3>No results</h3>
              <p>Try a different search term</p>
            </div>
          )}
        </div>
      )}

      {q && tab === 'courses' && (
        <div className="stack">
          {filteredCourses.length === 0 ? (
            <div className="empty-state"><h3>No courses found</h3><p>Try a different search term</p></div>
          ) : (
            filteredCourses.map((c) => (
              <Link key={c.id} to={`/courses/${c.id}`} style={{ textDecoration: 'none' }}>
                <Card className="card-row" style={{ marginBottom: 8 }}>
                  <span className="module-icon"><Icon name="courses" size={20} /></span>
                  <div className="card-body">
                    <div className="card-title">{c.title}</div>
                    <div className="card-sub">{c.subject} · {c.educationLevel}</div>
                  </div>
                </Card>
              </Link>
            ))
          )}
        </div>
      )}

      {q && tab === 'reels' && (
        <div className="stack">
          {filteredReels.length === 0 ? (
            <div className="empty-state"><h3>No reels found</h3><p>Try a different search term</p></div>
          ) : (
            filteredReels.map((r) => (
              <Link key={r.id} to="/reels" style={{ textDecoration: 'none' }}>
                <Card className="card-row" style={{ marginBottom: 8 }}>
                  <span className="module-icon" style={{ background: 'var(--accent-light)', color: 'var(--accent)' }}><Icon name="reels" size={20} /></span>
                  <div className="card-body">
                    <div className="card-title">{r.title}</div>
                    <div className="card-sub">{r.subject}</div>
                  </div>
                </Card>
              </Link>
            ))
          )}
        </div>
      )}

      {q && tab === 'users' && (
        <div className="stack">
          {filteredUsers.length === 0 ? (
            <div className="empty-state"><h3>No users found</h3><p>Try a different search term</p></div>
          ) : (
            filteredUsers.map((u) => (
              <Card key={u.id} className="card-row" style={{ marginBottom: 8 }}>
                <Avatar name={u.displayName} url={u.avatarUrl} size={40} />
                <div className="card-body">
                  <div className="card-title">{u.displayName}</div>
                  <div className="card-sub">{u.educationLevel} · {u.schoolName ?? 'Independent'}</div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  )
}
