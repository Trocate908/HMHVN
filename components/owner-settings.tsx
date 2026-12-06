import { changeOwnerPassword, inviteOwner } from '../app/admin/actions'

const messages: Record<string, string> = {
  'password-updated': 'Your password has been updated.',
  'password-invalid': 'Check your current password and use matching new passwords of 12–72 characters.',
  'password-error': 'Your password could not be updated. Please try again.',
  'invite-sent': 'The invitation was sent and owner access was granted.',
  'invite-invalid': 'Enter a valid email address and your current password.',
  'invite-error': 'The invitation could not be sent. The email may already have an account, or the email service may be unavailable.',
  'invite-grant-error': 'The invitation was sent, but owner access could not be granted. Contact the store administrator before using it.',
}

export function OwnerSettings({ status }: { status?: string }) {
  return <section className="admin-section" id="owner-settings">
    <h2>Owner settings</h2>
    {status && messages[status] && <p role="status" aria-live="polite">{messages[status]}</p>}
    <details className="admin-card">
      <summary>Change your password</summary>
      <form action={changeOwnerPassword} className="form admin-form">
        <label>Current password<input name="current_password" type="password" autoComplete="current-password" required /></label>
        <label>New password<input name="new_password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
        <label>Confirm new password<input name="confirm_password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
        <p>Use a unique password of at least 12 characters.</p>
        <button className="button">Update password</button>
      </form>
    </details>
    <details className="admin-card">
      <summary>Invite another owner</summary>
      <form action={inviteOwner} className="form admin-form">
        <p>Owners can manage products, orders and other owner invitations. The recipient will choose their own password.</p>
        <label>New owner email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
        <label>Your current password<input name="current_password" type="password" autoComplete="current-password" required /></label>
        <button className="button">Send owner invitation</button>
      </form>
    </details>
  </section>
}
