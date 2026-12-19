// Kahera cloud layer: Supabase Auth + the store-management API.
//
// Only the public URL and the anon (publishable) key reach the browser. Every
// permission is enforced by the database (RLS + SECURITY DEFINER functions);
// nothing here is a security boundary, it only shapes calls and errors.
import { createClient } from '@supabase/supabase-js';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configured = Boolean(URL_ && KEY);

export const supabase = configured
  ? createClient(URL_, KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'kahera:auth' },
    })
  : null;

// ---------------------------------------------------------------- errors

const MESSAGES = {
  // Supabase Auth (error.code)
  invalid_credentials: 'That email and password don\'t match. Check them and try again.',
  email_not_confirmed: 'Confirm your email first. We sent you a 6-digit code.',
  user_already_exists: 'An account with that email already exists. Sign in instead.',
  email_exists: 'An account with that email already exists. Sign in instead.',
  weak_password: 'Use at least 8 characters, with letters and numbers.',
  otp_expired: 'That code is wrong or has expired. Check it or send a new one.',
  over_email_send_rate_limit: 'Too many emails sent. Wait a minute, then try again.',
  over_request_rate_limit: 'Too many tries. Wait a minute, then try again.',
  same_password: 'Your new password must be different from the old one.',
  session_not_found: 'Your session has ended. Please sign in again.',
  refresh_token_not_found: 'Your session has ended. Please sign in again.',
  validation_failed: 'Check the email address and try again.',
  // Kahera database (kahera:<code>)
  not_authenticated: 'Your session has ended. Please sign in again.',
  email_not_verified: 'Confirm your email first.',
  forbidden: 'You don\'t have permission to do that in this store.',
  store_limit: 'An account can own up to 5 stores.',
  name_required: 'Enter a store name.',
  bad_email: 'Enter a valid email address.',
  bad_role: 'Pick Manager or Cashier.',
  already_member: 'That person is already in this store.',
  too_many_invitations: 'This store has too many pending invitations. Cancel some first.',
  invitation_not_found: 'This invitation is not for your account.',
  invitation_closed: 'This invitation was already used or cancelled.',
  invitation_expired: 'This invitation has expired. Ask the owner to send a new one.',
  owner_locked: 'The owner\'s access can\'t be changed.',
  store_suspended: 'This store is paused. Contact Kahera support.',
  subscription_expired: 'This store\'s plan has ended. Renew to make changes.',
  bad_plan: 'Pick Monthly or Yearly.',
  bad_reference: 'Enter the reference number from your receipt.',
  payment_pending: 'Your last payment is still being checked. Wait for it before sending another.',
  reference_used: 'That reference number was already used. Check your receipt.',
  reason_required: 'Say why the payment is rejected. The owner will see it.',
  already_reviewed: 'This payment was already checked.',
  bad_ref_code: 'That agent or referral code doesn\'t exist. Check it, or leave the box empty.',
  own_ref_code: 'You can\'t use the code of your own store.',
  agent_name_required: 'Enter the agent\'s name.',
  full_name_required: 'Enter your full name.',
  bad_gcash: 'Enter a 10-digit GCash number, like 917 123 4567.',
  city_required: 'Enter your city or municipality.',
  agent_inactive: 'This agent account was switched off. Message the Kahera page on Facebook.',
  own_agent_code: 'You can\'t use your own agent code for your own store. Leave the box empty.',
  nothing_owed: 'This agent has nothing to be paid yet.',
  already_earned: 'A commission or free month was already given for this store, so its code can\'t change.',
  store_not_found: 'Store not found.',
};

export class CloudError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.code = code;
    this.cause = cause;
  }
  get sessionEnded() {
    return ['not_authenticated', 'session_not_found', 'refresh_token_not_found', 'jwt_expired'].includes(this.code);
  }
}

function toError(e) {
  if (!e) return null;
  if (e instanceof CloudError) return e;
  const raw = String(e.message || e);
  let code = e.code || '';
  const k = raw.match(/kahera:([a-z_]+):/);
  if (k) code = k[1];
  else if (code === 'PGRST301' || /jwt expired/i.test(raw)) code = 'jwt_expired';
  else if (code === '23514') code = 'check_failed';
  else if (/fetch|network|load failed/i.test(raw) && !navigator.onLine) code = 'offline';
  const msg =
    MESSAGES[code] ||
    (code === 'jwt_expired' ? 'Your session has ended. Please sign in again.'
      : code === 'offline' ? 'You\'re offline. Connect to the internet and try again.'
      : code === 'check_failed' ? 'Some details are not in the right format. Check them and try again.'
      : 'Something went wrong. Please try again.');
  return new CloudError(code || 'unknown', msg, e);
}

let onSessionEnded = () => {};
/** Called when any call fails because the session is gone (expired/revoked). */
export function setSessionEndedHandler(fn) {
  onSessionEnded = fn;
}

async function run(promise) {
  if (!configured) throw new CloudError('not_configured', 'Kahera is not connected to its server on this copy of the app.');
  let res;
  try {
    res = await promise;
  } catch (e) {
    throw toError(e);
  }
  if (res && res.error) {
    const err = toError(res.error);
    if (err.sessionEnded) onSessionEnded(err);
    throw err;
  }
  return res ? res.data : undefined;
}

const rpc = (fn, args) => run(supabase.rpc(fn, args));

// ---------------------------------------------------------------- validation (UX only; the server re-checks)

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export function passwordProblem(pw) {
  if (!pw || pw.length < 8) return 'Use at least 8 characters.';
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return 'Use both letters and numbers.';
  if (pw.length > 72) return 'Use 72 characters or fewer.';
  return '';
}

// ---------------------------------------------------------------- auth

export const auth = {
  async session() {
    if (!configured) return null;
    const { data } = await supabase.auth.getSession();
    return data.session;
  },
  /**
   * Validates the stored session with the server (detects expired or revoked
   * sessions). { user } when valid, { invalid: true } when the server rejects
   * it, { user: null } when the server can't be reached (offline).
   */
  async user() {
    if (!configured) return { user: null, invalid: true };
    const { data, error } = await supabase.auth.getUser();
    if (!error) return { user: data.user };
    const invalid = error.name === 'AuthSessionMissingError' || [400, 401, 403, 404].includes(error.status);
    return { user: null, invalid };
  },
  onChange(fn) {
    if (!configured) return () => {};
    const { data } = supabase.auth.onAuthStateChange((event, session) => fn(event, session));
    return () => data.subscription.unsubscribe();
  },
  signUp: (email, password, fullName) =>
    run(supabase.auth.signUp({ email: email.trim().toLowerCase(), password, options: { data: { full_name: fullName } } })),
  verifySignup: (email, token) =>
    run(supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: 'email' })),
  resendSignup: (email) => run(supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase() })),
  signIn: (email, password) =>
    run(supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })),
  /** scope 'local' = this device, 'global' = every device. */
  async signOut(scope = 'local') {
    if (!configured) return;
    const { error } = await supabase.auth.signOut({ scope });
    // A session that is already gone server-side still counts as signed out.
    if (error && !/session/i.test(error.message)) throw toError(error);
  },
  requestReset: (email) => run(supabase.auth.resetPasswordForEmail(email.trim().toLowerCase())),
  verifyReset: (email, token) =>
    run(supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: 'recovery' })),
  setPassword: (password) => run(supabase.auth.updateUser({ password })),
  /** Re-checks the current password before changing it. */
  async changePassword(email, current, next) {
    await auth.signIn(email, current).catch((e) => {
      throw e.code === 'invalid_credentials' ? new CloudError('wrong_password', 'Your current password is incorrect.') : e;
    });
    return auth.setPassword(next);
  },
};

// ---------------------------------------------------------------- profile

export const profile = {
  get: (uid) => run(supabase.from('profiles').select('id, full_name, phone, locale').eq('id', uid).maybeSingle()),
  update: (uid, patch) =>
    run(supabase.from('profiles').update(patch).eq('id', uid).select('id, full_name, phone, locale').single()),
  isPlatformAdmin: async (uid) =>
    Boolean(await run(supabase.from('platform_admins').select('user_id').eq('user_id', uid).maybeSingle())),
};

// ---------------------------------------------------------------- stores

const DAY = 864e5;

/** DB row bundle (my_stores / admin_list_stores) -> the app's store object. */
export function toAppStore(x, extra = {}) {
  const st = x.store, sub = x.subscription || {}, set = x.settings || {};
  const phone = String(st.phone || '').replace(/^\+?63/, '').replace(/^0/, '');
  return {
    id: st.id,
    code: st.code,
    name: st.name,
    owner: st.owner_name || '',
    phone,
    brgy: st.barangay || '',
    city: st.city || '',
    address: st.address_line || '',
    province: st.province || '',
    postal: st.postal_code || '',
    email: st.email || '',
    business: st.business_name || '',
    tin: st.tin || '',
    photoPath: st.photo_path || null,
    plan: sub.plan_id || 'trial',
    subStatus: sub.status || null,
    status: st.status === 'active' ? 'active' : 'suspended',
    statusReason: st.status_reason || null,
    createdAt: Date.parse(st.created_at) || Date.now(),
    expires: sub.current_period_end ? Date.parse(sub.current_period_end) : Date.now() + 14 * DAY,
    payments: (x.payments || []).map((p) => ({
      amt: Number(p.amount_centavos) / 100,
      method: p.method || p.provider,
      ts: Date.parse(p.paid_at),
      plan: p.plan_id,
    })),
    payReq: x.payment_request
      ? {
          id: x.payment_request.id,
          status: x.payment_request.status,
          plan: x.payment_request.plan_id,
          amt: Number(x.payment_request.amount_centavos) / 100,
          ref: x.payment_request.reference,
          ts: Date.parse(x.payment_request.submitted_at),
          reviewedAt: x.payment_request.reviewed_at ? Date.parse(x.payment_request.reviewed_at) : null,
          note: x.payment_request.note || '',
        }
      : null,
    role: x.role || null,
    referral: x.referral ? { code: x.referral.code || '', name: x.referral.name || '', kind: x.referral.kind || '', source: x.referral.source || '' } : null,
    settings: set,
    avOff: set.logo_style === 'initials',
    avGv: set.logo_variant || 0,
    hasAv: set.logo_style === 'photo' && Boolean(st.photo_path),
    cloud: true,
    ...extra,
  };
}

export const stores = {
  async mine() {
    return (await rpc('my_stores')).map((x) => toAppStore(x));
  },
  create: (p) => rpc('create_store', { p }),
  /** The store's referral code (its store code) and how many stores joined with it. Owners only. */
  referrals: (storeId) => rpc('my_referrals', { p_store_id: storeId }),
  /** Owner-editable profile columns (the DB grants exactly these). */
  async updateProfile(storeId, s) {
    const phone = String(s.phone || '').replace(/\D/g, '').replace(/^63/, '').replace(/^0/, '');
    return run(
      supabase
        .from('stores')
        .update({
          name: s.name,
          owner_name: s.owner || null,
          phone: phone ? '0' + phone : null,
          email: s.email ? s.email.trim().toLowerCase() : null,
          address_line: s.address || null,
          barangay: s.brgy || null,
          city: s.city || null,
          province: s.province || null,
          postal_code: s.postal || null,
          business_name: s.business || null,
          tin: s.tin || null,
        })
        .eq('id', storeId)
        .select('id')
        .single(),
    );
  },
  updateSettings: (storeId, patch) =>
    run(supabase.from('store_settings').update(patch).eq('store_id', storeId).select('*').single()),
  setPhotoPath: (storeId, path) =>
    run(supabase.from('stores').update({ photo_path: path }).eq('id', storeId).select('id').single()),
  /** Uploads a data: URL (already resized by the app) as the store logo. */
  async uploadLogo(storeId, dataUrl) {
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${storeId}/logo-${Date.now()}.jpg`;
    await run(supabase.storage.from('store-photos').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false }));
    await stores.setPhotoPath(storeId, path);
    return path;
  },
  async logoUrl(path) {
    if (!path) return null;
    const data = await run(supabase.storage.from('store-photos').createSignedUrl(path, 3600));
    return data.signedUrl;
  },
};

// ---------------------------------------------------------------- members

export const members = {
  list: (storeId) => rpc('list_store_members', { p_store_id: storeId }),
  invitations: (storeId) =>
    run(
      supabase
        .from('store_invitations')
        .select('id, email, role, status, expires_at, created_at')
        .eq('store_id', storeId)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false }),
    ),
  invite: (storeId, email, role) => rpc('invite_store_member', { p_store_id: storeId, p_email: email, p_role: role }),
  revoke: (invitationId) => rpc('revoke_store_invitation', { p_invitation_id: invitationId }),
  setRole: (storeId, userId, role) =>
    rpc('update_store_member', { p_store_id: storeId, p_user_id: userId, p_role: role, p_status: null }),
  setStatus: (storeId, userId, status) =>
    rpc('update_store_member', { p_store_id: storeId, p_user_id: userId, p_role: null, p_status: status }),
  leave: (storeId) => rpc('leave_store', { p_store_id: storeId }),
  myInvitations: () => rpc('my_invitations'),
  respond: (invitationId, accept) => rpc('respond_to_invitation', { p_invitation_id: invitationId, p_accept: accept }),
};

// ---------------------------------------------------------------- platform admin

export const admin = {
  async stores() {
    return (await rpc('admin_list_stores')).map((x) =>
      toAppStore(x, { ownerEmail: x.owner_email, memberCount: x.member_count }),
    );
  },
  setStatus: (storeId, status, reason) =>
    rpc('admin_set_store_status', { p_store_id: storeId, p_status: status, p_reason: reason }),
  recordPayment: (storeId, plan, method, reference) =>
    rpc('admin_record_manual_payment', {
      p_store_id: storeId, p_plan_id: plan, p_method: method, p_reference: reference || null,
    }),
  /** GCash/BPI payments owners sent for checking, oldest first. */
  async pending() {
    return (await rpc('admin_pending_payments')).map((p) => ({
      id: p.id,
      storeId: p.store_id,
      storeName: p.store_name,
      storeCode: p.store_code,
      ownerEmail: p.owner_email,
      plan: p.plan_id,
      amt: Number(p.amount_centavos) / 100,
      ref: p.reference,
      method: p.method || 'gcash',
      ts: Date.parse(p.submitted_at),
      expires: p.current_period_end ? Date.parse(p.current_period_end) : null,
    }));
  },
  review: (paymentId, approve, note) =>
    rpc('admin_review_manual_payment', { p_payment_id: paymentId, p_approve: approve, p_note: note || null }),
  /** Sales agents with their stores and commissions (amounts in pesos). */
  async agents() {
    return (await rpc('admin_agents')).map((a) => ({
      id: a.id,
      code: a.code,
      name: a.name,
      phone: a.phone || '',
      payout: a.payout_number || '',
      note: a.note || '',
      active: a.active,
      earned: Number(a.earned_centavos) / 100,
      owed: Number(a.owed_centavos) / 100,
      lastPayout: a.last_payout
        ? { amt: Number(a.last_payout.amount_centavos) / 100, ref: a.last_payout.reference || '', ts: Date.parse(a.last_payout.paid_at) }
        : null,
      stores: (a.stores || []).map(agentStoreFields),
      email: a.email || '',
      paidOut: Number(a.paid_out_centavos || 0) / 100,
      withdrawal: agentWithdrawal(a.withdrawal),
    }));
  },
  /** Create (no id) or update an agent. */
  saveAgent: (a) =>
    rpc('admin_save_agent', {
      p: { id: a.id || null, name: a.name, phone: a.phone || null, email: a.email || null, payout_number: a.payout || null, note: a.note || null, active: a.active ?? null },
    }),
  /** Marks everything the agent is owed as paid (one GCash transfer). */
  payAgent: (agentId, reference) => rpc('admin_pay_agent', { p_agent_id: agentId, p_reference: reference || null }),
  /** Set or fix a store's agent/referral code ('' removes it). */
  setReferral: (storeId, code) => rpc('admin_set_store_referral', { p_store_id: storeId, p_code: code || '' }),
};

// ---------------------------------------------------------------- sales agents (their own page)

/** One of an agent's stores (amounts in pesos), as admin_agents and my_agent return it. */
function agentStoreFields(x) {
  return {
    id: x.id,
    name: x.name,
    code: x.code,
    city: x.city || '',
    createdAt: Date.parse(x.created_at),
    paidCount: Number(x.paid_count),
    earned: Number(x.earned_centavos) / 100,
    owed: Number(x.owed_centavos || 0) / 100,
    plan: x.plan_id,
    status: x.status || '',
    expires: x.current_period_end ? Date.parse(x.current_period_end) : null,
  };
}
const agentWithdrawal = (w) => (w ? { id: w.id, amt: Number(w.amount_centavos) / 100, ts: Date.parse(w.requested_at) } : null);

export const agent = {
  /** The signed-in user's agent record (null if they are not an agent). */
  async mine() {
    return this.fields(await rpc('my_agent'));
  },
  /** Become an agent: { name, payout, city }. Their code is ready at once. */
  async apply(a) {
    return this.fields(await rpc('apply_as_agent', { p: { name: a.name, payout_number: a.payout, city: a.city } }));
  },
  fields(a) {
    if (!a) return null;
    return {
      id: a.id,
      code: a.code,
      name: a.name,
      payout: a.payout_number || '',
      active: a.active,
      earned: Number(a.earned_centavos) / 100,
      owed: Number(a.owed_centavos) / 100,
      paidOut: Number(a.paid_out_centavos) / 100,
      withdrawal: agentWithdrawal(a.withdrawal),
      payouts: (a.payouts || []).map((p) => ({ amt: Number(p.amount_centavos) / 100, ref: p.reference || '', ts: Date.parse(p.paid_at) })),
      stores: (a.stores || []).map(agentStoreFields),
    };
  },
  /** Ask Kahera to send everything owed now. */
  withdraw: () => rpc('agent_request_withdrawal'),
};

// ---------------------------------------------------------------- referral links (kahera.co/?ref=AG-XXXX&src=flyer)

const REF_KEY = 'kahera:ref';
/** Keeps ?ref= and ?src= from the link the visitor came in on, for sign-up later (30 days). */
export function captureReferral() {
  try {
    const q = new URLSearchParams(location.search);
    const ref = (q.get('ref') || '').trim().slice(0, 20);
    const src = (q.get('src') || '').trim().slice(0, 40);
    if (ref || src) {
      const old = savedReferral();
      localStorage.setItem(REF_KEY, JSON.stringify({ ref: ref || old.ref, src: src || old.src, ts: Date.now() }));
    }
  } catch {}
}
/** { ref, src } saved from a link, or empty strings. */
export function savedReferral() {
  try {
    const v = JSON.parse(localStorage.getItem(REF_KEY) || 'null');
    if (v && Date.now() - v.ts < 30 * 864e5) return { ref: v.ref || '', src: v.src || '' };
  } catch {}
  return { ref: '', src: '' };
}
export function clearReferral() {
  try {
    localStorage.removeItem(REF_KEY);
  } catch {}
}
captureReferral();

// ---------------------------------------------------------------- plan billing (GCash or BPI, checked by hand until PayMongo)

// Where owners send plan payments (the user's own wallets). qr: an image in
// public/billing/ (served at /billing/...), or null until one is added. A wallet
// with placeholder: true is not offered to owners.
export const BILLING_GCASH = { name: 'Robert Jr Azucena', number: '0960 880 1181', placeholder: false, qr: '/billing/gcash-qr.png' };
// BPI: Kahera's BPI InstaPay QR (any bank or e-wallet app can scan it). No account number shown.
export const BILLING_BPI = { name: 'Robert Jr Azucena', number: null, placeholder: false, qr: '/billing/bpi-qr.png' };
export const BILLING_WALLETS = { gcash: BILLING_GCASH, bpi: BILLING_BPI };

export const billing = {
  submit: (storeId, plan, reference, method = 'gcash') =>
    rpc('submit_manual_payment', { p_store_id: storeId, p_plan_id: plan, p_reference: reference, p_method: method }),
};

// ---------------------------------------------------------------- GCash / BPI QR (store-photos/<store>/qr-<method>-<time>.jpg)

export const payQr = {
  async list(storeId) {
    return (await run(supabase.storage.from('store-photos').list(storeId, { limit: 100, search: 'qr-' }))) || [];
  },
  async upload(storeId, method, dataUrl) {
    const blob = await (await fetch(dataUrl)).blob();
    const name = `qr-${method}-${Date.now()}.jpg`;
    await run(supabase.storage.from('store-photos').upload(`${storeId}/${name}`, blob, { contentType: 'image/jpeg', upsert: false }));
    return name;
  },
  async download(storeId, name) {
    const blob = await run(supabase.storage.from('store-photos').download(`${storeId}/${name}`));
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  },
  /** Delete this method's QR files except `keep` (null = all). */
  async removeOld(storeId, method, keep) {
    const old = (await payQr.list(storeId)).map((o) => o.name).filter((n) => n.startsWith(`qr-${method}-`) && n !== keep);
    if (old.length) await run(supabase.storage.from('store-photos').remove(old.map((n) => `${storeId}/${n}`)));
  },
};

// ---------------------------------------------------------------- utang limit (owners/managers; RLS allows update)

export const credit = {
  async setLimit(storeId, customerId, centavos) {
    const rows = await run(
      supabase.from('credit_accounts').update({ credit_limit_centavos: centavos }).eq('store_id', storeId).eq('customer_id', customerId).select('*'),
    );
    if (!rows || !rows.length) throw new CloudError('no_credit_account', 'You can set a limit after their first utang.');
    return rows[0];
  },
};
