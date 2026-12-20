import { useState } from 'react';
import { Banner, Button, Card, CardTitle, ConfirmModal, Field, Modal, Pill } from './ui';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { relative } from '../lib/format';

/** Creates a manager login, or sets a new password for an existing one. */
function ManagerModal({ manager, restaurantId, onClose, onDone }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (manager) await api.patch(`/users/${manager.id}`, { password: form.password });
      else await api.post('/users', { ...form, restaurantId });
      onDone(manager ? `New password set for ${manager.email}. They have to sign in again.` : `Login created for ${form.email}.`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose}>
      <form onSubmit={submit} autoComplete="off">
        <h2 className="text-[24px] font-semibold text-cream">{manager ? 'Set a new password' : 'Create manager login'}</h2>
        <p className="mt-3 text-[14px] text-muted">{manager ? manager.email : `This account can manage ${restaurantId} only.`}</p>
        {error && <Banner tone="danger" className="mt-5">{error.message}</Banner>}
        <div className="mt-6 space-y-5">
          {!manager && (
            <>
              <Field label="Name"><input className="input" value={form.name} onChange={set('name')} maxLength={120} required autoFocus /></Field>
              <Field label="Email address"><input className="input" type="email" value={form.email} onChange={set('email')} autoComplete="off" required /></Field>
            </>
          )}
          <Field label="Password" hint="At least 8 characters. Give it to the manager yourself; no email is sent.">
            <input className="input" type="text" value={form.password} onChange={set('password')} minLength={8} maxLength={72} autoComplete="new-password" required />
          </Field>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-4">
          <Button type="submit" loading={busy}>{manager ? 'Set password' : 'Create login'}</Button>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function ManagersCard({ restaurantId }) {
  const { data, error, reload } = useApi(`/users?restaurantId=${restaurantId}`);
  const [modal, setModal] = useState(null); // { type, manager }
  const [message, setMessage] = useState(null);
  const users = data?.users || [];
  const close = () => setModal(null);

  const toggle = async (u) => {
    try {
      await api.patch(`/users/${u.id}`, { active: !u.active });
      setMessage(null);
      await reload();
    } catch (err) {
      setMessage({ tone: 'danger', text: err.message });
    }
  };

  const link = 'text-[13px] text-brand-300 hover:text-brand-200';
  return (
    <Card className="px-6 py-7">
      <CardTitle aside={<Button variant="soft" arrow={false} className="h-9 text-[13px]" onClick={() => setModal({ type: 'edit' })}>Create login</Button>}>Managers</CardTitle>
      {message && <Banner tone={message.tone} className="mb-5" onClose={() => setMessage(null)}>{message.text}</Banner>}
      {error && !data && <p className="text-[14px] text-bad">{error.message}</p>}
      {data && !users.length && <p className="text-[14px] text-muted">No manager yet. Create a login so the restaurant can edit its own menu and choose a plan.</p>}
      <ul className="divide-y divide-line/60">
        {users.map((u) => (
          <li key={u.id} className="py-4 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-cream">{u.name}</p>
                <p className="mt-0.5 break-all text-[13px] text-muted">{u.email} · last sign-in {relative(u.lastLoginAt)}</p>
              </div>
              <Pill tone={u.active ? 'ok' : 'neutral'}>{u.active ? 'Active' : 'Deactivated'}</Pill>
            </div>
            <div className="mt-3 flex flex-wrap gap-5">
              <button className={link} onClick={() => setModal({ type: 'edit', manager: u })}>New password</button>
              <button className={link} onClick={() => toggle(u)}>{u.active ? 'Deactivate' : 'Activate'}</button>
              <button className="text-[13px] text-bad/80 hover:text-bad" onClick={() => setModal({ type: 'delete', manager: u })}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {modal?.type === 'edit' && (
        <ManagerModal
          manager={modal.manager}
          restaurantId={restaurantId}
          onClose={close}
          onDone={(text) => {
            close();
            setMessage({ tone: 'success', text });
            reload();
          }}
        />
      )}
      {modal?.type === 'delete' && (
        <ConfirmModal
          title="Delete this login?"
          confirmLabel="Delete login"
          onClose={close}
          onConfirm={async () => {
            await api.del(`/users/${modal.manager.id}`);
            reload();
          }}
        >
          {modal.manager.email} will be signed out and can no longer sign in. The restaurant and its menu are not affected.
        </ConfirmModal>
      )}
    </Card>
  );
}
