import { useState, useEffect, useCallback, useRef } from 'react'
import Head from 'next/head'

// ─── Helpers ──────────────────────────────────────────────────────────────────
function initials(s) { return ((s.first_name?.[0] || '') + (s.last_name?.[0] || '')).toUpperCase() }
function colorIdx(s) { return (s.color_index ?? 0) % 6 }
function fmtDate(str) {
  if (!str) return '—'
  const d = new Date(str + 'T00:00:00')
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
function todayStr() { return new Date().toISOString().slice(0, 10) }
function daysUntil(dateStr) {
  if (!dateStr) return null
  return Math.round((new Date(dateStr + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 86400000)
}
function daysUntilLabel(dateStr, done) {
  if (!dateStr || done) return null
  const d = daysUntil(dateStr)
  if (d < 0) return { label: `Overdue by ${Math.abs(d)}d`, cls: 'overdue' }
  if (d === 0) return { label: 'Due today', cls: 'due-soon' }
  if (d <= 3) return { label: `Due in ${d}d`, cls: 'due-soon' }
  return { label: `Due ${fmtDate(dateStr)}`, cls: '' }
}

async function api(path, method = 'GET', body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error || `HTTP ${res.status}`)
  }
  return res.status === 204 ? null : res.json()
}

const MOODS = { great: '🌟', good: '😊', okay: '😐', tough: '😓' }
const PRIORITIES = { high: 'priority-high', medium: 'priority-medium', low: 'priority-low' }

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ toast }) {
  if (!toast) return null
  return (
    <div className="toast" style={{ transform: 'translateY(0)', opacity: 1 }}>
      <div className="toast-dot" style={{ background: toast.warn ? 'var(--amber)' : 'var(--green)' }} />
      {toast.msg}
    </div>
  )
}

// ─── Confirm dialog ───────────────────────────────────────────────────────────
function ConfirmDialog({ confirm, onConfirm, onCancel }) {
  if (!confirm) return null
  return (
    <div className="confirm-overlay" onClick={onCancel}>
      <div className="confirm-box" onClick={e => e.stopPropagation()}>
        <h3>{confirm.title}</h3>
        <p>{confirm.message}</p>
        <div className="confirm-actions">
          <button className="btn btn-secondary" onClick={onCancel}>Cancel</button>
          <button className="btn btn-danger" onClick={onConfirm}>{confirm.action || 'Delete'}</button>
        </div>
      </div>
    </div>
  )
}

// ─── Modal wrapper ─────────────────────────────────────────────────────────────
function Modal({ open, onClose, title, children, footer }) {
  if (!open) return null
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
        {footer && <div className="modal-actions">{footer}</div>}
      </div>
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────
function Empty({ icon, title, message, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{message}</p>
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  )
}

// ─── Session card ─────────────────────────────────────────────────────────────
function SessionCard({ session, onDelete }) {
  const topics = session.topics ? session.topics.split(',').map(t => t.trim()).filter(Boolean) : []
  return (
    <div className="session-card">
      <div className="session-card-header">
        <div>
          <span className="session-date">{fmtDate(session.date)}</span>
          <span style={{ color: 'var(--text-muted)', fontSize: 12, marginLeft: 8 }}>
            {MOODS[session.mood] || '😊'} {session.mood || 'good'}
          </span>
        </div>
        <span className="session-duration">{session.duration}</span>
      </div>
      {session.notes && <div className="session-notes">{session.notes}</div>}
      <div className="session-tags">
        {topics.map((t, i) => <span key={i} className="tag tag-topic">{t}</span>)}
        {session.homework && (
          <span className="tag tag-homework">
            HW: {session.homework.slice(0, 50)}{session.homework.length > 50 ? '…' : ''}
          </span>
        )}
      </div>
      <div className="session-actions">
        <button className="icon-btn danger" onClick={() => onDelete(session.id)}>🗑 Delete</button>
      </div>
    </div>
  )
}

// ─── Assignment item ──────────────────────────────────────────────────────────
function AssignmentItem({ a, onToggle, onDelete, showDelete }) {
  const due = daysUntilLabel(a.due_date, a.done)
  return (
    <div className="assignment-item">
      <button
        className={`assignment-check${a.done ? ' done' : ''}`}
        onClick={() => onToggle(a)}
        aria-label={a.done ? 'Mark incomplete' : 'Mark complete'}
      >
        {a.done && '✓'}
      </button>
      <div className="assignment-body">
        <div className={`assignment-title${a.done ? ' done' : ''}`}>{a.title}</div>
        <div className="assignment-meta">
          {due && <span className={due.cls}>{due.label}</span>}
          {a.priority && <span className={`priority-chip ${PRIORITIES[a.priority] || ''}`}>{a.priority}</span>}
          {a.notes && <span title={a.notes}>📌 {a.notes.slice(0, 40)}{a.notes.length > 40 ? '…' : ''}</span>}
        </div>
      </div>
      {showDelete && (
        <button className="icon-btn danger" onClick={() => onDelete(a.id)} style={{ marginLeft: 'auto' }}>🗑</button>
      )}
    </div>
  )
}

// ─── Student form fields (reused for add + edit) ──────────────────────────────
function StudentFormFields({ form, setForm }) {
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  return (
    <>
      <div className="form-row">
        <div className="form-group">
          <label className="form-label">First name</label>
          <input className="form-input" value={form.first_name || ''} onChange={e => set('first_name', e.target.value)} placeholder="Alex" />
        </div>
        <div className="form-group">
          <label className="form-label">Last name</label>
          <input className="form-input" value={form.last_name || ''} onChange={e => set('last_name', e.target.value)} placeholder="Smith" />
        </div>
      </div>
      <div className="form-row">
        <div className="form-group">
          <label className="form-label">Subject</label>
          <input className="form-input" value={form.subject || ''} onChange={e => set('subject', e.target.value)} placeholder="Maths, Physics…" />
        </div>
        <div className="form-group">
          <label className="form-label">Level / Year</label>
          <input className="form-input" value={form.level || ''} onChange={e => set('level', e.target.value)} placeholder="Year 10, GCSE…" />
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Goals / notes</label>
        <textarea className="form-textarea" value={form.goals || ''} onChange={e => set('goals', e.target.value)} placeholder="What is this student working towards?" />
      </div>
      <div className="form-row">
        <div className="form-group">
          <label className="form-label">Hourly rate (optional)</label>
          <input className="form-input" value={form.rate || ''} onChange={e => set('rate', e.target.value)} placeholder="£30" />
        </div>
        <div className="form-group">
          <label className="form-label">Parent/guardian contact</label>
          <input className="form-input" value={form.contact || ''} onChange={e => set('contact', e.target.value)} placeholder="Phone or email" />
        </div>
      </div>
    </>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const [loading, setLoading] = useState(true)
  const [students, setStudents] = useState([])
  const [sessions, setSessions] = useState([])
  const [assignments, setAssignments] = useState([])
  const [plans, setPlans] = useState({})
  const [currentId, setCurrentId] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [toast, setToast] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const confirmCbRef = useRef(null)
  const toastTimer = useRef(null)

  // Modal states
  const [addStudentOpen, setAddStudentOpen] = useState(false)
  const [editStudentOpen, setEditStudentOpen] = useState(false)
  const [logSessionOpen, setLogSessionOpen] = useState(false)
  const [addAssignmentOpen, setAddAssignmentOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)

  // Form states
  const [studentForm, setStudentForm] = useState({})
  const [sessionForm, setSessionForm] = useState({ date: todayStr(), duration: '60 min', mood: 'good' })
  const [assignmentForm, setAssignmentForm] = useState({ priority: 'medium' })
  const [planForm, setPlanForm] = useState({ duration: '60 min' })
  const [saving, setSaving] = useState(false)

  // ─── Toast helper ────────────────────────────────────────────────────────────
  const showToast = useCallback((msg, warn = false) => {
    setToast({ msg, warn })
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2500)
  }, [])

  // ─── Confirm helper ──────────────────────────────────────────────────────────
  const showConfirm = useCallback((title, message, action, cb) => {
    setConfirm({ title, message, action })
    confirmCbRef.current = cb
  }, [])

  // ─── Load all data ────────────────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      try {
        const [s, se, a] = await Promise.all([
          api('/api/students'),
          api('/api/sessions'),
          api('/api/assignments'),
        ])
        setStudents(s || [])
        setSessions(se || [])
        setAssignments(a || [])
        if (s && s.length > 0) setCurrentId(s[0].id)
      } catch (e) {
        showToast('Failed to load data: ' + e.message, true)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [showToast])

  // Load plan when student changes
  useEffect(() => {
    if (!currentId || plans[currentId] !== undefined) return
    api(`/api/plans?student_id=${currentId}`)
      .then(data => setPlans(p => ({ ...p, [currentId]: data || null })))
      .catch(() => {})
  }, [currentId, plans])

  // ─── Derived data ─────────────────────────────────────────────────────────────
  const student = students.find(s => s.id === currentId)
  const studentSessions = sessions.filter(s => s.student_id === currentId).sort((a, b) => b.date.localeCompare(a.date))
  const studentAssignments = assignments.filter(a => a.student_id === currentId)
  const pendingAssignments = studentAssignments.filter(a => !a.done)
  const doneAssignments = studentAssignments.filter(a => a.done)
  const plan = plans[currentId]

  // ─── Students ─────────────────────────────────────────────────────────────────
  async function handleAddStudent() {
    if (!studentForm.first_name?.trim() || !studentForm.last_name?.trim()) {
      showToast('Enter first and last name', true); return
    }
    setSaving(true)
    try {
      const newS = await api('/api/students', 'POST', {
        ...studentForm,
        color_index: students.length % 6,
      })
      setStudents(prev => [...prev, newS])
      setCurrentId(newS.id)
      setAddStudentOpen(false)
      setStudentForm({})
      showToast(`${newS.first_name} added`)
    } catch (e) { showToast(e.message, true) }
    finally { setSaving(false) }
  }

  async function handleUpdateStudent() {
    if (!studentForm.first_name?.trim() || !studentForm.last_name?.trim()) {
      showToast('Enter first and last name', true); return
    }
    setSaving(true)
    try {
      const updated = await api(`/api/students/${currentId}`, 'PUT', studentForm)
      setStudents(prev => prev.map(s => s.id === currentId ? updated : s))
      setEditStudentOpen(false)
      showToast('Student updated')
    } catch (e) { showToast(e.message, true) }
    finally { setSaving(false) }
  }

  function handleDeleteStudent() {
    if (!student) return
    showConfirm(
      `Remove ${student.first_name} ${student.last_name}?`,
      'This will delete all their sessions, assignments, and plans. This cannot be undone.',
      'Remove student',
      async () => {
        setSaving(true)
        try {
          await api(`/api/students/${currentId}`, 'DELETE')
          setStudents(prev => prev.filter(s => s.id !== currentId))
          setSessions(prev => prev.filter(s => s.student_id !== currentId))
          setAssignments(prev => prev.filter(a => a.student_id !== currentId))
          setPlans(p => { const n = { ...p }; delete n[currentId]; return n })
          const remaining = students.filter(s => s.id !== currentId)
          setCurrentId(remaining.length > 0 ? remaining[0].id : null)
          setEditStudentOpen(false)
          showToast('Student removed')
        } catch (e) { showToast(e.message, true) }
        finally { setSaving(false) }
      }
    )
  }

  // ─── Sessions ─────────────────────────────────────────────────────────────────
  async function handleLogSession() {
    if (!sessionForm.notes?.trim()) { showToast('Add session notes', true); return }
    setSaving(true)
    try {
      const payload = { ...sessionForm, student_id: currentId }
      const newSess = await api('/api/sessions', 'POST', payload)
      setSessions(prev => [newSess, ...prev])
      // Auto-create homework assignment
      if (sessionForm.homework?.trim()) {
        const asgn = await api('/api/assignments', 'POST', {
          student_id: currentId,
          title: sessionForm.homework.trim(),
          priority: 'medium',
          notes: `Set in session: ${fmtDate(sessionForm.date)}`,
          done: false,
        })
        setAssignments(prev => [...prev, asgn])
      }
      setLogSessionOpen(false)
      setSessionForm({ date: todayStr(), duration: '60 min', mood: 'good' })
      showToast('Session logged' + (sessionForm.homework ? ' · Homework added' : ''))
    } catch (e) { showToast(e.message, true) }
    finally { setSaving(false) }
  }

  function handleDeleteSession(id) {
    showConfirm('Delete this session?', 'This cannot be undone.', 'Delete', async () => {
      try {
        await api(`/api/sessions?id=${id}`, 'DELETE')
        setSessions(prev => prev.filter(s => s.id !== id))
        showToast('Session deleted')
      } catch (e) { showToast(e.message, true) }
    })
  }

  // ─── Assignments ──────────────────────────────────────────────────────────────
  async function handleAddAssignment() {
    if (!assignmentForm.title?.trim()) { showToast('Enter assignment title', true); return }
    setSaving(true)
    try {
      const newA = await api('/api/assignments', 'POST', { ...assignmentForm, student_id: currentId, done: false })
      setAssignments(prev => [...prev, newA])
      setAddAssignmentOpen(false)
      setAssignmentForm({ priority: 'medium' })
      showToast('Assignment added')
    } catch (e) { showToast(e.message, true) }
    finally { setSaving(false) }
  }

  async function handleToggleAssignment(a) {
    try {
      const updated = await api('/api/assignments', 'PUT', { id: a.id, done: !a.done })
      setAssignments(prev => prev.map(x => x.id === a.id ? updated : x))
    } catch (e) { showToast(e.message, true) }
  }

  function handleDeleteAssignment(id) {
    showConfirm('Delete this assignment?', 'This cannot be undone.', 'Delete', async () => {
      try {
        await api(`/api/assignments?id=${id}`, 'DELETE')
        setAssignments(prev => prev.filter(a => a.id !== id))
        showToast('Assignment deleted')
      } catch (e) { showToast(e.message, true) }
    })
  }

  // ─── Plans ────────────────────────────────────────────────────────────────────
  async function handleSavePlan() {
    setSaving(true)
    try {
      const saved = await api('/api/plans', 'POST', { ...planForm, student_id: currentId })
      setPlans(p => ({ ...p, [currentId]: saved }))
      setPlanOpen(false)
      showToast('Plan saved')
    } catch (e) { showToast(e.message, true) }
    finally { setSaving(false) }
  }

  function handleClearPlan() {
    showConfirm('Clear this plan?', 'The session plan will be removed.', 'Clear plan', async () => {
      try {
        await api(`/api/plans?student_id=${currentId}`, 'DELETE')
        setPlans(p => ({ ...p, [currentId]: null }))
        showToast('Plan cleared')
      } catch (e) { showToast(e.message, true) }
    })
  }

  function openConvertPlan() {
    if (!plan) return
    setSessionForm({
      date: plan.session_date || todayStr(),
      duration: plan.duration || '60 min',
      topics: plan.topics || '',
      notes: [plan.topics ? `Topics: ${plan.topics}` : '', plan.reminders ? `Reminders: ${plan.reminders}` : ''].filter(Boolean).join('\n\n'),
      mood: 'good',
      homework: '',
    })
    setLogSessionOpen(true)
  }

  // ─── Sidebar ──────────────────────────────────────────────────────────────────
  function renderSidebar() {
    const todayFmt = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
    return (
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1>📚 Tutor Dashboard</h1>
          <p>{todayFmt}</p>
        </div>
        <div className="students-list">
          <div className="students-list-label">Students</div>
          {students.length === 0 && (
            <p style={{ fontSize: 12, color: 'var(--text-muted)', padding: '8px 10px' }}>No students yet</p>
          )}
          {students.map(s => {
            const pending = assignments.filter(a => a.student_id === s.id && !a.done).length
            return (
              <div
                key={s.id}
                className={`student-item${s.id === currentId ? ' active' : ''}`}
                onClick={() => { setCurrentId(s.id); setActiveTab('overview') }}
              >
                <div className={`student-avatar color-${colorIdx(s)}`}>{initials(s)}</div>
                <div className="student-info">
                  <div className="student-name">{s.first_name} {s.last_name}</div>
                  <div className="student-subject">{s.subject}{s.level ? ` · ${s.level}` : ''}</div>
                </div>
                {pending > 0 && <span className="pending-badge">{pending}</span>}
              </div>
            )
          })}
        </div>
        <button className="add-student-btn" onClick={() => { setStudentForm({}); setAddStudentOpen(true) }}>
          ＋ Add student
        </button>
      </aside>
    )
  }

  // ─── Overview tab ─────────────────────────────────────────────────────────────
  function renderOverview() {
    const lastSess = studentSessions[0]
    const nextDays = plan?.session_date ? daysUntil(plan.session_date) : null
    const nextLabel = nextDays === null ? 'not planned'
      : nextDays === 0 ? 'Today!' : nextDays > 0 ? `In ${nextDays} days` : `${Math.abs(nextDays)} days ago`
    return (
      <>
        <div className="stats-row">
          <div className="stat-card">
            <div className="stat-label">Sessions</div>
            <div className="stat-value" style={{ color: 'var(--accent)' }}>{studentSessions.length}</div>
            <div className="stat-sub">total logged</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Assignments</div>
            <div className="stat-value" style={{ color: 'var(--amber)' }}>{pendingAssignments.length}</div>
            <div className="stat-sub">{doneAssignments.length} completed</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Last session</div>
            <div className="stat-value" style={{ fontSize: 15, paddingTop: 4, color: 'var(--teal)' }}>{lastSess ? fmtDate(lastSess.date) : '—'}</div>
            <div className="stat-sub">{lastSess?.duration || ''}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Next session</div>
            <div className="stat-value" style={{ fontSize: 15, paddingTop: 4, color: 'var(--green)' }}>{plan?.session_date ? fmtDate(plan.session_date) : '—'}</div>
            <div className="stat-sub">{nextLabel}</div>
          </div>
        </div>

        <div className="section-header"><div className="section-title">Recent sessions</div></div>
        {studentSessions.length === 0
          ? <Empty icon="📝" title="No sessions logged" message='Click "Log session" to record your first session.' />
          : studentSessions.slice(0, 3).map(s => <SessionCard key={s.id} session={s} onDelete={handleDeleteSession} />)
        }

        <div className="divider" />
        <div className="section-header"><div className="section-title">Pending assignments</div></div>
        {pendingAssignments.length === 0
          ? <Empty icon="✅" title="All caught up" message="No pending assignments." />
          : pendingAssignments.slice(0, 5).map(a => (
            <AssignmentItem key={a.id} a={a} onToggle={handleToggleAssignment} onDelete={handleDeleteAssignment} showDelete={false} />
          ))
        }
      </>
    )
  }

  // ─── Sessions tab ─────────────────────────────────────────────────────────────
  function renderSessions() {
    return (
      <>
        <div className="section-header">
          <div className="section-title">All sessions</div>
          <button className="btn btn-secondary btn-sm" onClick={() => { setSessionForm({ date: todayStr(), duration: '60 min', mood: 'good' }); setLogSessionOpen(true) }}>＋ Log session</button>
        </div>
        {studentSessions.length === 0
          ? <Empty icon="📝" title="No sessions yet" message="Log your first session to start tracking progress." />
          : studentSessions.map(s => <SessionCard key={s.id} session={s} onDelete={handleDeleteSession} />)
        }
      </>
    )
  }

  // ─── Assignments tab ──────────────────────────────────────────────────────────
  function renderAssignments() {
    const sorted = [...studentAssignments].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1
      if (!a.due_date) return 1
      return a.due_date.localeCompare(b.due_date)
    })
    return (
      <>
        <div className="section-header">
          <div className="section-title">Assignments</div>
          <button className="btn btn-secondary btn-sm" onClick={() => { setAssignmentForm({ priority: 'medium' }); setAddAssignmentOpen(true) }}>＋ Add assignment</button>
        </div>
        {sorted.length === 0
          ? <Empty icon="✅" title="No assignments" message="Add an assignment to track student work." />
          : sorted.map(a => <AssignmentItem key={a.id} a={a} onToggle={handleToggleAssignment} onDelete={handleDeleteAssignment} showDelete />)
        }
      </>
    )
  }

  // ─── Plan tab ─────────────────────────────────────────────────────────────────
  function renderPlan() {
    if (!plan) {
      return (
        <Empty icon="🗓" title="No plan yet" message="Plan your next session to stay organised."
          action={<button className="btn btn-primary" onClick={() => { setPlanForm({ duration: '60 min' }); setPlanOpen(true) }}>Plan next session</button>}
        />
      )
    }
    const days = plan.session_date ? daysUntil(plan.session_date) : null
    const daysMsg = days === null ? '' : days < 0 ? `${Math.abs(days)} days ago` : days === 0 ? 'Today!' : `In ${days} days`
    const daysColor = days === null ? '' : days < 0 ? 'var(--red)' : days === 0 ? 'var(--green)' : 'var(--teal)'
    return (
      <>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 600 }}>
              {plan.session_date ? fmtDate(plan.session_date) : 'Date TBD'}
              {daysMsg && <span style={{ color: daysColor, marginLeft: 8, fontSize: 14 }}>· {daysMsg}</span>}
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{plan.duration}</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => { setPlanForm({ duration: plan.duration || '60 min', session_date: plan.session_date || '', topics: plan.topics || '', materials: plan.materials || '', reminders: plan.reminders || '' }); setPlanOpen(true) }}>✏️ Edit plan</button>
            <button className="btn btn-danger btn-sm" onClick={handleClearPlan}>Clear</button>
          </div>
        </div>
        {plan.topics && <div className="planner-card"><div className="planner-label">Topics to cover</div><p style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>{plan.topics}</p></div>}
        {plan.materials && <div className="planner-card"><div className="planner-label">Materials / resources</div><p style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>{plan.materials}</p></div>}
        {plan.reminders && <div className="planner-card"><div className="planner-label">Reminders</div><p style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>{plan.reminders}</p></div>}
        <button className="btn btn-primary" onClick={openConvertPlan}>✅ Convert to session log</button>
      </>
    )
  }

  // ─── Profile tab ──────────────────────────────────────────────────────────────
  function renderProfile() {
    if (!student) return null
    return (
      <>
        <div className="profile-header">
          <div className={`profile-avatar color-${colorIdx(student)}`}>{initials(student)}</div>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>{student.first_name} {student.last_name}</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{student.subject}{student.level ? ` · ${student.level}` : ''}</p>
          </div>
          <button className="btn btn-secondary btn-sm" style={{ marginLeft: 'auto' }}
            onClick={() => { setStudentForm({ ...student }); setEditStudentOpen(true) }}>✏️ Edit</button>
        </div>
        <div className="planner-grid">
          <div className="planner-card" style={{ marginBottom: 0 }}>
            <div className="planner-label">Contact</div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{student.contact || '—'}</p>
          </div>
          <div className="planner-card" style={{ marginBottom: 0 }}>
            <div className="planner-label">Hourly rate</div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{student.rate || '—'}</p>
          </div>
        </div>
        {student.goals && (
          <div className="planner-card" style={{ marginTop: 14 }}>
            <div className="planner-label">Goals & notes</div>
            <p style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>{student.goals}</p>
          </div>
        )}
        <div className="divider" />
        <div className="stats-row" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
          <div className="stat-card"><div className="stat-label">Total sessions</div><div className="stat-value" style={{ color: 'var(--accent)' }}>{studentSessions.length}</div></div>
          <div className="stat-card"><div className="stat-label">Completed</div><div className="stat-value" style={{ color: 'var(--green)' }}>{doneAssignments.length}</div></div>
          <div className="stat-card"><div className="stat-label">Pending</div><div className="stat-value" style={{ color: 'var(--amber)' }}>{pendingAssignments.length}</div></div>
        </div>
      </>
    )
  }

  // ─── Render ───────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="spinner" />
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Loading…</p>
      </div>
    )
  }

  const tabContent = {
    overview: renderOverview,
    sessions: renderSessions,
    assignments: renderAssignments,
    plan: renderPlan,
    profile: renderProfile,
  }

  return (
    <>
      <Head><title>Tutor Dashboard</title></Head>

      <div className="layout">
        {renderSidebar()}

        <div className="main">
          {!student ? (
            <div className="no-student">
              <div style={{ fontSize: 40 }}>🎓</div>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>Select a student</h2>
                <p style={{ fontSize: 13 }}>Choose from the sidebar or add a new student to get started.</p>
              </div>
            </div>
          ) : (
            <>
              {/* Topbar */}
              <div className="topbar">
                <div className="topbar-student">
                  <div className={`topbar-avatar color-${colorIdx(student)}`}>{initials(student)}</div>
                  <div className="topbar-info">
                    <h2>{student.first_name} {student.last_name}</h2>
                    <p>{student.subject}{student.level ? ` · ${student.level}` : ''} · Last session: {studentSessions[0] ? fmtDate(studentSessions[0].date) : 'None yet'}</p>
                  </div>
                </div>
                <div className="topbar-actions">
                  <button className="btn btn-secondary btn-sm" onClick={() => { setSessionForm({ date: todayStr(), duration: '60 min', mood: 'good' }); setLogSessionOpen(true) }}>＋ Log session</button>
                  <button className="btn btn-secondary btn-sm" onClick={() => { setAssignmentForm({ priority: 'medium' }); setAddAssignmentOpen(true) }}>＋ Assignment</button>
                  <button className="btn btn-primary btn-sm" onClick={() => { setPlanForm(plan ? { ...plan } : { duration: '60 min' }); setPlanOpen(true) }}>📅 Plan next session</button>
                </div>
              </div>

              {/* Tabs */}
              <div className="tabs">
                {[
                  { id: 'overview', label: '📊 Overview' },
                  { id: 'sessions', label: '📝 Sessions' },
                  { id: 'assignments', label: '✅ Assignments', badge: pendingAssignments.length },
                  { id: 'plan', label: '🗓 Next Session' },
                  { id: 'profile', label: '👤 Profile' },
                ].map(t => (
                  <button key={t.id} className={`tab${activeTab === t.id ? ' active' : ''}`} onClick={() => setActiveTab(t.id)}>
                    {t.label}
                    {t.badge > 0 && <span className="tab-badge">{t.badge}</span>}
                  </button>
                ))}
              </div>

              {/* Tab content */}
              <div className="content">
                {tabContent[activeTab]?.()}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Modals ── */}

      {/* Add Student */}
      <Modal open={addStudentOpen} onClose={() => setAddStudentOpen(false)} title="Add student"
        footer={<>
          <button className="btn btn-secondary" onClick={() => setAddStudentOpen(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleAddStudent} disabled={saving}>Add student</button>
        </>}>
        <StudentFormFields form={studentForm} setForm={setStudentForm} />
      </Modal>

      {/* Edit Student */}
      <Modal open={editStudentOpen} onClose={() => setEditStudentOpen(false)} title="Edit student"
        footer={<>
          <button className="btn btn-danger" onClick={handleDeleteStudent} disabled={saving} style={{ marginRight: 'auto' }}>Remove student</button>
          <button className="btn btn-secondary" onClick={() => setEditStudentOpen(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleUpdateStudent} disabled={saving}>Save changes</button>
        </>}>
        <StudentFormFields form={studentForm} setForm={setStudentForm} />
      </Modal>

      {/* Log Session */}
      <Modal open={logSessionOpen} onClose={() => setLogSessionOpen(false)} title="Log session"
        footer={<>
          <button className="btn btn-secondary" onClick={() => setLogSessionOpen(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleLogSession} disabled={saving}>Save session</button>
        </>}>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Date</label>
            <input className="form-input" type="date" value={sessionForm.date || ''} onChange={e => setSessionForm(f => ({ ...f, date: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Duration</label>
            <select className="form-select" value={sessionForm.duration || '60 min'} onChange={e => setSessionForm(f => ({ ...f, duration: e.target.value }))}>
              {['30 min', '60 min', '90 min', '120 min'].map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Topics covered</label>
          <input className="form-input" value={sessionForm.topics || ''} onChange={e => setSessionForm(f => ({ ...f, topics: e.target.value }))} placeholder="e.g. Quadratic equations, factoring" />
        </div>
        <div className="form-group">
          <label className="form-label">Session notes</label>
          <textarea className="form-textarea" style={{ minHeight: 120 }} value={sessionForm.notes || ''} onChange={e => setSessionForm(f => ({ ...f, notes: e.target.value }))} placeholder="What did you cover? Any breakthroughs or struggles?" />
        </div>
        <div className="form-group">
          <label className="form-label">Mood / engagement</label>
          <select className="form-select" value={sessionForm.mood || 'good'} onChange={e => setSessionForm(f => ({ ...f, mood: e.target.value }))}>
            <option value="great">🌟 Great — very engaged</option>
            <option value="good">😊 Good — on track</option>
            <option value="okay">😐 Okay — distracted</option>
            <option value="tough">😓 Tough — struggled</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Homework set this session</label>
          <textarea className="form-textarea" style={{ minHeight: 70 }} value={sessionForm.homework || ''} onChange={e => setSessionForm(f => ({ ...f, homework: e.target.value }))} placeholder="Any homework assigned? This will auto-create an assignment." />
        </div>
      </Modal>

      {/* Add Assignment */}
      <Modal open={addAssignmentOpen} onClose={() => setAddAssignmentOpen(false)} title="Add assignment"
        footer={<>
          <button className="btn btn-secondary" onClick={() => setAddAssignmentOpen(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleAddAssignment} disabled={saving}>Add assignment</button>
        </>}>
        <div className="form-group">
          <label className="form-label">Task</label>
          <input className="form-input" value={assignmentForm.title || ''} onChange={e => setAssignmentForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Complete exercises 4.3–4.7" />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Due date</label>
            <input className="form-input" type="date" value={assignmentForm.due_date || ''} onChange={e => setAssignmentForm(f => ({ ...f, due_date: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Priority</label>
            <select className="form-select" value={assignmentForm.priority || 'medium'} onChange={e => setAssignmentForm(f => ({ ...f, priority: e.target.value }))}>
              <option value="high">🔴 High</option>
              <option value="medium">🟡 Medium</option>
              <option value="low">🟢 Low</option>
            </select>
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Notes</label>
          <textarea className="form-textarea" style={{ minHeight: 70 }} value={assignmentForm.notes || ''} onChange={e => setAssignmentForm(f => ({ ...f, notes: e.target.value }))} placeholder="Any extra instructions?" />
        </div>
      </Modal>

      {/* Plan Next Session */}
      <Modal open={planOpen} onClose={() => setPlanOpen(false)} title="Plan next session"
        footer={<>
          <button className="btn btn-secondary" onClick={() => setPlanOpen(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSavePlan} disabled={saving}>Save plan</button>
        </>}>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Next session date</label>
            <input className="form-input" type="date" value={planForm.session_date || ''} onChange={e => setPlanForm(f => ({ ...f, session_date: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Duration</label>
            <select className="form-select" value={planForm.duration || '60 min'} onChange={e => setPlanForm(f => ({ ...f, duration: e.target.value }))}>
              {['30 min', '60 min', '90 min', '120 min'].map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Topics to cover</label>
          <textarea className="form-textarea" value={planForm.topics || ''} onChange={e => setPlanForm(f => ({ ...f, topics: e.target.value }))} placeholder="What do you plan to cover next time?" />
        </div>
        <div className="form-group">
          <label className="form-label">Materials / resources</label>
          <textarea className="form-textarea" value={planForm.materials || ''} onChange={e => setPlanForm(f => ({ ...f, materials: e.target.value }))} placeholder="Worksheets, textbook pages, practice problems…" />
        </div>
        <div className="form-group">
          <label className="form-label">Reminders / things to check</label>
          <textarea className="form-textarea" value={planForm.reminders || ''} onChange={e => setPlanForm(f => ({ ...f, reminders: e.target.value }))} placeholder="Check homework, revisit concept X…" />
        </div>
      </Modal>

      {/* Confirm dialog */}
      <ConfirmDialog
        confirm={confirm}
        onConfirm={() => { setConfirm(null); confirmCbRef.current?.() }}
        onCancel={() => setConfirm(null)}
      />

      {/* Toast */}
      <Toast toast={toast} />
    </>
  )
}
