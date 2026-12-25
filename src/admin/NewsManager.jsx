import { useState } from 'react';
import useAsync from '../hooks/useAsync.js';
import { adminApi } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { ConfirmDialog, PageHeader, StateBlock } from './ui.jsx';

const BLANK = { title: '', body: '', published: true };

export default function NewsManager() {
  const { data, loading, error, reload, setData } = useAsync(() => adminApi.news.list(), []);
  const [form, setForm] = useState(BLANK);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setForm(BLANK);
    setEditingId(null);
    setErrors({});
  };

  const startEdit = (post) => {
    setForm({ title: post.title, body: post.body, published: post.published });
    setEditingId(post.id);
    setErrors({});
    setNotice('');
    document.getElementById('news-title')?.focus();
  };

  const save = async (e) => {
    e.preventDefault();
    const found = {};
    if (form.title.trim().length < 3) found.title = 'Give the post a title (at least 3 characters).';
    if (form.body.trim().length < 3) found.body = 'Write the announcement.';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setNotice('');
    try {
      if (editingId) {
        const updated = await adminApi.news.update(editingId, form);
        setData(data.map((p) => (p.id === editingId ? updated : p)));
        setNotice('Post updated.');
      } else {
        const created = await adminApi.news.create(form);
        setData([created, ...(data || [])]);
        setNotice(created.published ? 'Post published to the website.' : 'Draft saved.');
      }
      reset();
    } catch (err) {
      setErrors(err.fields || {});
      setNotice(err.message);
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (post) => {
    setNotice('');
    try {
      const updated = await adminApi.news.update(post.id, { published: !post.published });
      setData(data.map((p) => (p.id === post.id ? updated : p)));
      setNotice(updated.published ? `“${post.title}” is now live.` : `“${post.title}” moved to drafts.`);
    } catch (err) {
      setNotice(err.message);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await adminApi.news.remove(pending.id);
      setData(data.filter((p) => p.id !== pending.id));
      if (editingId === pending.id) reset();
      setNotice('Post deleted.');
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
      setPending(null);
    }
  };

  return (
    <>
      <PageHeader title="News" subtitle="Post announcements to the News section of the website." />

      <div className="news-admin">
        <form className="panel composer" onSubmit={save} noValidate>
          <h2>{editingId ? 'Edit post' : 'New post'}</h2>

          <label htmlFor="news-title">Title</label>
          <input
            id="news-title"
            value={form.title}
            maxLength={200}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            aria-invalid={!!errors.title}
          />
          {errors.title && <p className="admin-error">{errors.title}</p>}

          <label htmlFor="news-body">Announcement</label>
          <textarea
            id="news-body"
            rows={9}
            value={form.body}
            maxLength={10000}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            aria-invalid={!!errors.body}
          />
          {errors.body && <p className="admin-error">{errors.body}</p>}

          <label className="check" htmlFor="news-published">
            <input
              id="news-published"
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm({ ...form, published: e.target.checked })}
            />
            Show on the website now
          </label>

          <div className="composer-actions">
            {editingId && (
              <button type="button" className="a-btn a-btn-ghost" onClick={reset}>
                Cancel
              </button>
            )}
            <button type="submit" className="a-btn a-btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save changes' : form.published ? 'Publish' : 'Save draft'}
            </button>
          </div>
        </form>

        <section className="post-list" aria-label="All posts">
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
          <StateBlock
            loading={loading}
            error={error}
            onRetry={reload}
            empty={data && !data.length ? 'No posts yet. Write the first one.' : null}
          >
            {data?.map((post) => (
              <article key={post.id} className={`post ${editingId === post.id ? 'is-editing' : ''}`}>
                <div className="post-meta">
                  <span className={`chip ${post.published ? 'chip-live' : 'chip-draft'}`}>
                    {post.published ? 'Live' : 'Draft'}
                  </span>
                  <time dateTime={post.created_at}>{formatDate(post.created_at, true)}</time>
                </div>
                <h3>{post.title}</h3>
                <p className="post-body">{post.body}</p>
                <div className="post-actions">
                  <button type="button" className="a-btn a-btn-text" onClick={() => startEdit(post)}>
                    Edit
                  </button>
                  <button type="button" className="a-btn a-btn-text" onClick={() => togglePublished(post)}>
                    {post.published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    className="a-btn a-btn-text a-btn-danger-text"
                    onClick={() => setPending(post)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </StateBlock>
        </section>
      </div>

      <ConfirmDialog
        open={!!pending}
        title="Delete post?"
        message={pending ? `“${pending.title}” will be removed from the website permanently.` : ''}
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
        busy={busy}
      />
    </>
  );
}
