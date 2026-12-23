import { ValidationError, type CollectionConfig } from 'payload'

import { isAdmin } from '../lib/access'
import { publicUrl } from '../lib/email/links'
import { panelAccountChangedEmail, panelResetEmail } from '../lib/email/templates'

/**
 * The shortest panel password. Payload's own minimum is 3 characters, and one
 * account holds every participant's personal data (audit, 22.12.2026).
 */
export const PANEL_PASSWORD_MIN = 12

/** Throws for a password that is there and too short; an absent one means "no change". */
function refuseShortPassword(password: unknown) {
  if (typeof password !== 'string' || !password || password.length >= PANEL_PASSWORD_MIN) return
  throw new ValidationError({
    collection: 'users',
    errors: [
      { path: 'password', message: `Hasło musi mieć co najmniej ${PANEL_PASSWORD_MIN} znaków.` },
    ],
  })
}

/** `req.context` key: this account's password is being changed in this update. */
const passwordChangedKey = (id: number | string) => `panelPasswordChanged:${id}`

/**
 * Panel accounts (Agata, Mateusz). Participants have NO accounts — a booking
 * is a form, not a login — so this is the only `auth` collection.
 */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: 'Konto',
    plural: 'Konta panelu',
  },
  admin: {
    useAsTitle: 'email',
    group: 'System',
  },
  auth: {
    // Payload's default cookie has no `Secure` flag — the login could be sent
    // over plain http (audit in abcwspinania, 25.10.2026). Locally the panel
    // runs on http, hence the condition.
    cookies: {
      sameSite: 'Lax',
      secure: process.env.NODE_ENV === 'production',
    },
    // Our own email, linking from `PUBLIC_URL`: Payload's default takes the
    // address from the request and leaves it out when it is not on the CSRF
    // list — a bare `/admin/reset/…` no mail client can open (abcwspinania,
    // 21.12.2026).
    forgotPassword: {
      generateEmailSubject: () => panelResetEmail('').subject,
      generateEmailHTML: ({ token } = {}) =>
        panelResetEmail(`${publicUrl()}/admin/reset/${token ?? ''}`).html,
    },
  },
  // The very first account is created on the panel's first-user screen:
  // Payload registers it with access checks skipped.
  access: {
    admin: isAdmin,
    create: isAdmin,
    read: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  hooks: {
    // Payload's own minimum is 3 characters. Two hooks, because there are two
    // ways to set a password: a save in the panel (the plain password is in the
    // data only here, before it is hashed) and the emailed reset link, whose
    // `beforeValidate` gets the account WITHOUT the new password — the limit
    // did not hold there until 23.12.2026.
    beforeValidate: [
      ({ data }) => {
        refuseShortPassword(data?.password)
        return data
      },
    ],
    beforeOperation: [
      ({ args, operation }) => {
        if (operation === 'resetPassword') {
          refuseShortPassword((args as { data?: { password?: unknown } }).data?.password)
        }
        return args
      },
    ],
    // The owner is emailed after a change of password or address (from
    // abcwspinania, decided there 13.10.2026). Payload's "Zmień hasło" does not
    // ask for the current password, so a panel left open on someone else's
    // computer is enough to take the account over — this is how the owner
    // finds out. The email points to "forgot password", whose link goes to
    // the owner's inbox.
    //
    // The new password is only visible here, before Payload hashes it and
    // drops it from the data, so this hook marks the change and `afterChange`
    // sends. Keyed by id: one request can update several accounts. A reset
    // through the emailed link runs no update hooks
    // (`auth/operations/resetPassword.js`) and sends nothing — that link
    // already proved the inbox.
    beforeChange: [
      ({ data, operation, originalDoc, req }) => {
        if (
          operation === 'update' &&
          originalDoc &&
          typeof data.password === 'string' &&
          data.password
        ) {
          req.context[passwordChangedKey(originalDoc.id)] = true
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation !== 'update' || !previousDoc) return doc
        const password = req.context[passwordChangedKey(doc.id)] === true
        const emailChanged = previousDoc.email !== doc.email
        if (!password && !emailChanged) return doc
        const user = req.user
        const byOwner = user?.collection === 'users' && user.id === doc.id
        const email = panelAccountChangedEmail({
          name: doc.name,
          password,
          newEmail: emailChanged ? doc.email : null,
          changedAt: new Date(),
          changedBy: user && !byOwner ? user.email : null,
          forgotUrl: `${publicUrl()}/admin/forgot`,
        })
        // The OLD address first: after a takeover that changed it, the old
        // one is the owner's. A failed email is logged; the change stays.
        const to = [...new Set([previousDoc.email, doc.email])]
        for (const address of to) {
          try {
            await req.payload.sendEmail({
              to: address,
              subject: email.subject,
              html: email.html,
              text: email.text,
            })
          } catch (err) {
            req.payload.logger.error({ err, user: doc.id }, 'panel account change email failed')
          }
        }
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Imię i nazwisko',
    },
  ],
}
