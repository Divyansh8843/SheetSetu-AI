import { Amplify } from 'aws-amplify';
import {
  confirmSignIn,
  fetchAuthSession,
  getCurrentUser,
  signIn,
  signOut,
  signUp,
  confirmSignUp,
} from 'aws-amplify/auth';
import type { UserRole } from './types';

const USER_POOL_ID = (import.meta.env.VITE_COGNITO_USER_POOL_ID ?? '').trim();
const CLIENT_ID = (import.meta.env.VITE_COGNITO_CLIENT_ID ?? '').trim();
const AWS_REGION = (import.meta.env.VITE_AWS_REGION ?? 'ap-south-1').trim() || 'ap-south-1';

const ROLE_PRIORITY: UserRole[] = ['admin', 'ngo', 'volunteer', 'requester'];

let amplifyConfigured = false;

export function isCognitoConfigured(): boolean {
  return Boolean(USER_POOL_ID && CLIENT_ID);
}

function ensureConfigured(): boolean {
  if (!isCognitoConfigured()) {
    return false;
  }
  if (!amplifyConfigured) {
    Amplify.configure({
      Auth: {
        Cognito: {
          userPoolId: USER_POOL_ID,
          userPoolClientId: CLIENT_ID,
        },
      },
    });
    amplifyConfigured = true;
  }
  return true;
}

export function getAwsRegion(): string {
  return AWS_REGION;
}

export function mapGroupsToRole(groups: unknown, customRole?: unknown): UserRole {
  const normalized = new Set(
    (Array.isArray(groups) ? groups : [])
      .map((g) => String(g).trim().toLowerCase())
      .filter(Boolean)
  );

  const claimedRole = typeof customRole === 'string'
    ? customRole.trim().toLowerCase()
    : '';
  if (['requester', 'ngo', 'volunteer', 'admin'].includes(claimedRole)) {
    return claimedRole as UserRole;
  }

  for (const candidate of ROLE_PRIORITY) {
    if (normalized.has(candidate)) {
      return candidate;
    }
  }
  return 'requester';
}

export interface AuthSessionInfo {
  username: string;
  email: string;
  role: UserRole;
  idToken: string | null;
  expiresAtMs: number | null;
}

export type SignInOutcome =
  | ({ status: 'SIGNED_IN' } & AuthSessionInfo)
  | { status: 'NEW_PASSWORD_REQUIRED' };

function normalizeAuthError(err: unknown): Error {
  const name = (err as { name?: string })?.name ?? '';
  const message = err instanceof Error ? err.message : String(err ?? '');

  if (
    name === 'NotAuthorizedException' ||
    name === 'UserNotFoundException' ||
    /incorrect username or password/i.test(message) ||
    /user does not exist/i.test(message)
  ) {
    return new Error('Wrong username or password');
  }

  if (
    name === 'NetworkError' ||
    /network/i.test(message) ||
    /failed to fetch/i.test(message) ||
    /timeout/i.test(message)
  ) {
    return new Error('Network problem, try again');
  }

  return new Error(message || 'Unable to sign in');
}

export async function getIdTokenAndRole(forceRefresh = false): Promise<{
  idToken: string | null;
  email: string;
  role: UserRole;
  expiresAtMs: number | null;
}> {
  if (!ensureConfigured()) {
    return { idToken: null, email: '', role: 'requester', expiresAtMs: null };
  }
  const session = await fetchAuthSession({ forceRefresh });
  const rawToken = session.tokens?.idToken;
  const idToken = rawToken ? rawToken.toString() : null;
  const payload = rawToken?.payload as Record<string, unknown> | undefined;
  const email = typeof payload?.email === 'string' ? payload.email : '';
  const role = mapGroupsToRole(
    payload?.['cognito:groups'],
    payload?.['custom:role']
  );
  const expSec = typeof payload?.exp === 'number' ? payload.exp : null;
  const expiresAtMs = expSec !== null ? expSec * 1000 : null;
  return { idToken, email, role, expiresAtMs };
}

export async function getCurrentSession(): Promise<AuthSessionInfo | null> {
  if (!ensureConfigured()) {
    return null;
  }
  try {
    const current = await getCurrentUser();
    const { idToken, email, role, expiresAtMs } = await getIdTokenAndRole(false);
    if (!idToken) {
      return null;
    }
    return {
      username: current.username,
      email,
      role,
      idToken,
      expiresAtMs,
    };
  } catch {
    return null;
  }
}

export async function signInUser(username: string, password: string): Promise<SignInOutcome> {
  if (!ensureConfigured()) {
    throw new Error('Cognito is not configured');
  }
  try {
    const result = await signIn({
      username: username.trim(),
      password,
    });

    if (result.isSignedIn) {
      const current = await getCurrentUser();
      const { idToken, email, role, expiresAtMs } = await getIdTokenAndRole(false);
      return {
        status: 'SIGNED_IN',
        username: current.username,
        email,
        role,
        idToken,
        expiresAtMs,
      };
    }

    if (result.nextStep?.signInStep === 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED') {
      return { status: 'NEW_PASSWORD_REQUIRED' };
    }

    throw new Error(`Additional sign-in step required: ${result.nextStep?.signInStep ?? 'UNKNOWN'}`);
  } catch (err) {
    throw normalizeAuthError(err);
  }
}

export interface SignUpOutcome {
  status: 'CONFIRM' | 'DONE';
  username: string;
}

export async function signUpUser(
  email: string,
  password: string,
  role: UserRole,
  fullName: string
): Promise<SignUpOutcome> {
  if (!ensureConfigured()) {
    throw new Error('Cognito is not configured');
  }

  const result = await signUp({
    username: email.trim(),
    password,
    options: {
      userAttributes: {
        email: email.trim(),
        name: fullName.trim(),
        'custom:role': role,
      },
    },
  });

  if (result.isSignUpComplete) {
    return { status: 'DONE', username: email.trim() };
  }
  return { status: 'CONFIRM', username: email.trim() };
}

export async function confirmSignUpUser(email: string, code: string): Promise<void> {
  if (!ensureConfigured()) {
    throw new Error('Cognito is not configured');
  }
  await confirmSignUp({ username: email.trim(), confirmationCode: code.trim() });
}

export async function confirmNewPassword(newPassword: string): Promise<AuthSessionInfo> {
  if (!ensureConfigured()) {
    throw new Error('Cognito is not configured');
  }
  try {
    const result = await confirmSignIn({
      challengeResponse: newPassword,
    });
    if (!result.isSignedIn) {
      throw new Error(
        `Additional sign-in step required: ${result.nextStep?.signInStep ?? 'UNKNOWN'}`
      );
    }
    const current = await getCurrentUser();
    const { idToken, email, role, expiresAtMs } = await getIdTokenAndRole(false);
    return {
      username: current.username,
      email,
      role,
      idToken,
      expiresAtMs,
    };
  } catch (err) {
    throw normalizeAuthError(err);
  }
}

export async function signOutUser(): Promise<void> {
  if (!ensureConfigured()) {
    return;
  }
  await signOut();
}
