import React, { useState, useEffect, useCallback } from 'react';
import {
  Bug,
  LayoutDashboard,
  List,
  Plus,
  LogOut,
  Search,
  Pencil,
  Trash2,
  CheckCircle,
  Clock,
  AlertCircle
} from 'lucide-react';
import { api } from './api.js';

const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];
const BLANK_ISSUE = {
  title: '',
  description: '',
  priority: 'Medium',
  status: 'Open',
  assignedTo: ''
};

function friendlyError(err) {
  if (err?.status === 0) {
    return 'Unable to reach the server. Check your connection and try again.';
  }
  if (err?.status === 400) {
    return err.message || 'Please check the highlighted details.';
  }
  return err?.message || 'Something went wrong. Please try again.';
}

function readStoredSession() {
  try {
    const raw = sessionStorage.getItem('bugtrack');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token && parsed?.user?.id ? parsed : null;
  } catch {
    return null;
  }
}

function AuthView({ onLogin, initialMessage = '' }) {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState(initialMessage);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = Object.fromEntries(new FormData(e.target));
      const data = await api(`/auth/${register ? 'register' : 'login'}`, null, {
        method: 'POST',
        body: payload
      });
      onLogin(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="authcard">
        <div className="brand">
          <Bug /> BugTrack
        </div>
        <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
        <p>One workspace for every software issue.</p>
        <form onSubmit={handleSubmit}>
          {register && (
            <label>
              Name
              <input name="name" required maxLength={80} />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={register ? 8 : undefined}
              required
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Register' : 'Sign in'}
          </button>
        </form>
        <button
          type="button"
          className="link"
          onClick={() => {
            setRegister(!register);
            setError('');
          }}
        >
          {register ? 'Already registered? Sign in' : 'New here? Create an account'}
        </button>
      </div>
    </div>
  );
}

function IssueModal({
  form,
  users,
  currentUserId,
  busy,
  error,
  fieldErrors = {},
  onChange,
  onClose,
  onSave
}) {
  const isEdit = Boolean(form._id);
  const canReassign = !isEdit || form.reportedBy?._id === currentUserId;
  const titleLength = form.title.length;
  const descriptionLength = form.description.length;

  return (
    <div className="overlay">
      <section className="modal" role="dialog" aria-modal="true" aria-label="Issue editor">
        <h2>{isEdit ? 'Edit issue' : 'Report an issue'}</h2>
        <form onSubmit={onSave}>
          <label>
            Title
            <input
              required
              maxLength={120}
              aria-invalid={Boolean(fieldErrors.title)}
              value={form.title}
              onChange={(e) => onChange({ ...form, title: e.target.value })}
            />
            <small className={titleLength > 120 ? 'error' : undefined}>
              {titleLength}/120
            </small>
            {fieldErrors.title && (
              <small className="error">{fieldErrors.title}</small>
            )}
          </label>
          <label>
            Description
            <textarea
              required
              maxLength={4000}
              rows={5}
              aria-invalid={Boolean(fieldErrors.description)}
              value={form.description}
              onChange={(e) => onChange({ ...form, description: e.target.value })}
            />
            <small className={descriptionLength > 4000 ? 'error' : undefined}>
              {descriptionLength}/4000
            </small>
            {fieldErrors.description && (
              <small className="error">{fieldErrors.description}</small>
            )}
          </label>
          <div className="pair">
            {[
              ['priority', PRIORITIES],
              ['status', STATUSES]
            ].map(([key, options]) => (
              <label key={key}>
                {key}
                <select
                  value={form[key]}
                  onChange={(e) => onChange({ ...form, [key]: e.target.value })}
                >
                  {options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <label>
            Assign to
            <select
              disabled={!canReassign}
              value={form.assignedTo}
              onChange={(e) => onChange({ ...form, assignedTo: e.target.value })}
            >
              <option value="">Unassigned</option>
              {users.map((user) => (
                <option key={user._id} value={user._id}>
                  {user.name}
                </option>
              ))}
            </select>
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="actions">
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Saving…' : 'Save issue'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Workspace({ session, onLogout }) {
  const [page, setPage] = useState('Dashboard');
  const [issues, setIssues] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({});
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [status, setStatus] = useState('');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const token = session.token;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const buildIssuesPath = useCallback(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (status) params.set('status', status);
    if (priority) params.set('priority', priority);
    if (page === 'My issues') params.set('assignedTo', 'me');
    const qs = params.toString();
    return qs ? `/issues?${qs}` : '/issues';
  }, [debouncedSearch, status, priority, page]);

  const loadMeta = useCallback(async () => {
    const [userList, issueStats] = await Promise.all([
      api('/users', token, { onUnauthorized: onLogout }),
      api('/issues/stats', token, { onUnauthorized: onLogout })
    ]);
    setUsers(userList);
    setStats(issueStats);
  }, [token, onLogout]);

  const loadIssues = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api(buildIssuesPath(), token, { onUnauthorized: onLogout });
      setIssues(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [buildIssuesPath, token, onLogout]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [list, userList, issueStats] = await Promise.all([
        api(buildIssuesPath(), token, { onUnauthorized: onLogout }),
        api('/users', token, { onUnauthorized: onLogout }),
        api('/issues/stats', token, { onUnauthorized: onLogout })
      ]);
      setIssues(list);
      setUsers(userList);
      setStats(issueStats);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [buildIssuesPath, token, onLogout]);

  useEffect(() => {
    loadMeta().catch((err) => setError(err.message));
  }, [loadMeta]);

  useEffect(() => {
    loadIssues();
  }, [loadIssues]);

  function openEditor(issue = null) {
    setFormError('');
    setFieldErrors({});
    setNotice('');
    setForm(
      issue
        ? {
            _id: issue._id,
            title: issue.title,
            description: issue.description,
            priority: issue.priority,
            status: issue.status,
            reportedBy: issue.reportedBy,
            assignedTo: issue.assignedTo?._id || ''
          }
        : { ...BLANK_ISSUE }
    );
    api('/users', token, { onUnauthorized: onLogout })
      .then(setUsers)
      .catch(() => {});
  }

  async function handleSave(e) {
    e.preventDefault();
    const title = form.title.trim();
    const description = form.description.trim();

    const nextFieldErrors = {};
    if (!title) nextFieldErrors.title = 'Title is required.';
    else if (title.length > 120)
      nextFieldErrors.title = 'Title is too long (max 120 characters).';
    if (!description) nextFieldErrors.description = 'Description is required.';
    else if (description.length > 4000)
      nextFieldErrors.description =
        'Description is too long (max 4000 characters).';

    if (Object.keys(nextFieldErrors).length) {
      setFieldErrors(nextFieldErrors);
      setFormError(Object.values(nextFieldErrors)[0]);
      return;
    }

    setBusy(true);
    setFormError('');
    setFieldErrors({});
    try {
      const payload = {
        title,
        description,
        priority: form.priority,
        status: form.status,
        assignedTo: form.assignedTo || null
      };

      await api(form._id ? `/issues/${form._id}` : '/issues', token, {
        method: form._id ? 'PUT' : 'POST',
        body: payload,
        onUnauthorized: onLogout
      });

      setForm(null);
      setNotice('Issue saved');
      await loadAll();
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(issue) {
    if (!confirm('Delete this issue permanently?')) return;
    setError('');
    setNotice('');
    try {
      await api(`/issues/${issue._id}`, token, {
        method: 'DELETE',
        onUnauthorized: onLogout
      });
      setNotice('Issue deleted');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const hasActiveFilters = Boolean(debouncedSearch || status || priority);

  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <Bug /> BugTrack
        </div>
        <small>WORKSPACE</small>
        {[
          ['Dashboard', LayoutDashboard],
          ['All issues', List],
          ['My issues', CheckCircle]
        ].map(([name, Icon]) => (
          <button
            key={name}
            type="button"
            className={page === name ? 'nav active' : 'nav'}
            onClick={() => {
              setPage(name);
              setSearch('');
              setDebouncedSearch('');
              setPriority('');
              setStatus('');
              setError('');
              setNotice('');
            }}
          >
            <Icon size={18} />
            {name}
          </button>
        ))}
        <div className="account">
          <strong>{session.user.name}</strong>
          <button type="button" className="nav" onClick={() => onLogout('')}>
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>

      <main>
        <header>
          <div>
            <small>ENGINEERING / WORKSPACE</small>
            <h1>{page}</h1>
            <p>Track, prioritize and resolve software issues.</p>
          </div>
          <button type="button" className="primary" onClick={() => openEditor()}>
            <Plus size={18} /> New issue
          </button>
        </header>

        {error && (
          <div role="alert" className="error">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')}>
              Dismiss
            </button>
          </div>
        )}

        {notice && (
          <div role="status" className="notice">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')}>
              Dismiss
            </button>
          </div>
        )}

        {page === 'Dashboard' && (
          <div className="stats">
            {[
              ['Total issues', 'total', List],
              ['Open', 'Open', AlertCircle],
              ['In progress', 'In Progress', Clock],
              ['Resolved', 'Resolved', CheckCircle],
              ['Closed', 'Closed', CheckCircle]
            ].map(([label, key, Icon]) => (
              <div className="stat" key={key}>
                <Icon size={20} />
                <span>{label}</span>
                <strong>{stats[key] ?? '—'}</strong>
              </div>
            ))}
          </div>
        )}

        <section className="panel">
          <h2>{page === 'Dashboard' ? 'Issue overview' : page}</h2>
          <div className="filters">
            <div className="search">
              <Search size={18} />
              <input
                aria-label="Search issues"
                placeholder="Search title and description…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearch('');
                }}
              />
            </div>
            <select
              aria-label="Filter status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                className="link"
                onClick={() => {
                  setSearch('');
                  setDebouncedSearch('');
                  setStatus('');
                  setPriority('');
                }}
              >
                Clear
              </button>
            )}
            {!loading && (
              <small>
                {issues.length} {issues.length === 1 ? 'issue' : 'issues'}
              </small>
            )}
          </div>

          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Issue</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assignee</th>
                  <th>Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {issues.map((issue) => {
                  const isReporter = issue.reportedBy?._id === session.user.id;
                  const isAssignee = issue.assignedTo?._id === session.user.id;
                  return (
                    <tr key={issue._id}>
                      <td>
                        <strong>{issue.title}</strong>
                        <details>
                          <summary>Details</summary>
                          <p>{issue.description}</p>
                          <small>Reported by {issue.reportedBy?.name || 'Unknown'}</small>
                        </details>
                      </td>
                      <td>
                        <span className={`pill ${issue.priority.toLowerCase()}`}>
                          {issue.priority}
                        </span>
                      </td>
                      <td>
                        <span className="pill status">{issue.status}</span>
                      </td>
                      <td>{issue.assignedTo?.name || 'Unassigned'}</td>
                      <td>{new Date(issue.updatedAt).toLocaleDateString()}</td>
                      <td>
                        <div className="actions">
                          {(isReporter || isAssignee) && (
                            <button
                              type="button"
                              title="Edit issue"
                              aria-label="Edit issue"
                              onClick={() => openEditor(issue)}
                            >
                              <Pencil size={16} />
                            </button>
                          )}
                          {isReporter && (
                            <button
                              type="button"
                              title="Delete issue"
                              aria-label="Delete issue"
                              onClick={() => handleDelete(issue)}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!issues.length && (
            <div className="empty">
              {loading
                ? 'Loading issues…'
                : hasActiveFilters
                  ? 'No issues match your current search or filters.'
                  : page === 'My issues'
                    ? 'No issues are currently assigned to you.'
                    : 'No issues found. Create an issue to get started.'}
            </div>
          )}
        </section>
      </main>

      {form && (
        <IssueModal
          form={form}
          users={users}
          currentUserId={session.user.id}
          busy={busy}
          error={formError}
          fieldErrors={fieldErrors}
          onChange={setForm}
          onClose={() => {
            setForm(null);
            setFormError('');
            setFieldErrors({});
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(readStoredSession);
  const [authMessage, setAuthMessage] = useState('');

  const handleLogin = useCallback((nextSession) => {
    sessionStorage.setItem('bugtrack', JSON.stringify(nextSession));
    setAuthMessage('');
    setSession(nextSession);
  }, []);

  const handleLogout = useCallback((message = '') => {
    sessionStorage.removeItem('bugtrack');
    setAuthMessage(typeof message === 'string' ? message : '');
    setSession(null);
  }, []);

  return session ? (
    <Workspace session={session} onLogout={handleLogout} />
  ) : (
    <AuthView onLogin={handleLogin} initialMessage={authMessage} />
  );
}
