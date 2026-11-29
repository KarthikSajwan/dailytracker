import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { isConfigured, supabase } from './lib/supabase'
import { clearLocalData, getMeta, setMeta } from './lib/db'
import { setSyncUser, syncNow } from './lib/sync'
import { useWorkouts } from './lib/queries'
import { IconDumbbell, IconProgress, IconTarget, IconToday } from './components/Icons'
import { Login } from './pages/Login'
import { Setup } from './pages/Setup'
import { Today } from './pages/Today'
import { WorkoutHome } from './pages/WorkoutHome'
import { WorkoutEditor } from './pages/WorkoutEditor'
import { Progress } from './pages/Progress'
import { Goals } from './pages/Goals'
import { More } from './pages/More'
import { TasksEditor } from './pages/TasksEditor'
import { Exercises } from './pages/Exercises'
import { ExerciseDetail } from './pages/ExerciseDetail'

export default function App() {
  if (!isConfigured) return <Setup />
  return <AuthGate />
}

function AuthGate() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [readyFor, setReadyFor] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const uid = session?.user.id ?? null
  useEffect(() => {
    if (!uid) { setSyncUser(null); return }
    let cancelled = false
    ;(async () => {
      // A different account signed in on this device: start from a clean local store.
      const prev = await getMeta<string>('userId')
      if (prev && prev !== uid) await clearLocalData()
      await setMeta('userId', uid)
      setSyncUser(uid)
      if (!cancelled) setReadyFor(uid)
      void syncNow()
    })()
    return () => { cancelled = true }
  }, [uid])

  if (session === undefined) return null
  if (!session) return <Login />
  if (readyFor !== uid) return null
  return <Shell email={session.user.email ?? ''} />
}

function Shell({ email }: { email: string }) {
  const { pathname } = useLocation()
  // The live workout logger is a full-screen view without the tab bar (design/Workout.dc.html).
  const fullscreen = /^\/workout\/[^/]+$/.test(pathname)
  return (
    <>
      <main className={`app ${fullscreen ? 'fullscreen' : ''}`}>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/workout" element={<WorkoutHome />} />
          <Route path="/workout/:id" element={<WorkoutEditor />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/settings" element={<More email={email} />} />
          <Route path="/settings/tasks" element={<TasksEditor />} />
          <Route path="/settings/exercises" element={<Exercises />} />
          <Route path="/exercise/:id" element={<ExerciseDetail />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!fullscreen && <TabBar />}
    </>
  )
}

function TabBar() {
  const workouts = useWorkouts()
  const live = workouts?.some((w) => !w.ended_at)
  const tab = (to: string, label: string, Icon: typeof IconToday, dot = false) => (
    <NavLink to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
      <Icon />
      {dot && <span className="live" aria-label="Workout in progress" />}
      {label}
    </NavLink>
  )
  return (
    <nav className="tabbar" aria-label="Main">
      <div className="inner">
        {tab('/', 'Today', IconToday)}
        {tab('/workout', 'Log', IconDumbbell, live)}
        {tab('/progress', 'Progress', IconProgress)}
        {tab('/goals', 'Goals', IconTarget)}
      </div>
    </nav>
  )
}
