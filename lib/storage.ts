import { storage } from "wxt/storage";
import type { ConnectionState, RevisionSessionState, UserInfo } from "./types";

// Extension storage keys
const TOKEN_KEY = "local:auth_token";
const USER_KEY = "local:user_info";
const CONNECTED_KEY = "local:connected";
const REVISION_KEY = "local:revision_state";
const PENDING_NOTE_KEY = "local:pending_note";

export interface PendingNote {
  questionId: number;
  title: string;
  slug: string;
}

export async function getToken(): Promise<string | null> {
  return await storage.getItem<string>(TOKEN_KEY);
}

export async function setToken(token: string): Promise<void> {
  await storage.setItem(TOKEN_KEY, token);
}

export async function removeToken(): Promise<void> {
  await storage.removeItem(TOKEN_KEY);
}

export async function getUserInfo(): Promise<UserInfo | null> {
  return await storage.getItem<UserInfo>(USER_KEY);
}

export async function setUserInfo(user: UserInfo): Promise<void> {
  await storage.setItem(USER_KEY, user);
}

export async function removeUserInfo(): Promise<void> {
  await storage.removeItem(USER_KEY);
}

export async function getConnected(): Promise<boolean> {
  return (await storage.getItem<boolean>(CONNECTED_KEY)) ?? false;
}

export async function setConnected(connected: boolean): Promise<void> {
  await storage.setItem(CONNECTED_KEY, connected);
}

export async function getConnectionState(): Promise<ConnectionState> {
  const [connected, token, user] = await Promise.all([
    getConnected(),
    getToken(),
    getUserInfo(),
  ]);
  return { connected, token, user };
}

export async function clearConnectionState(): Promise<void> {
  await Promise.all([removeToken(), removeUserInfo(), setConnected(false)]);
}

export async function getRevisionState(): Promise<RevisionSessionState> {
  const state = await storage.getItem<RevisionSessionState>(REVISION_KEY);
  return (
    state ?? {
      active: false,
      sessionId: null,
      mode: null,
      questionsAssigned: [],
      currentIndex: 0,
      questionsSolved: [],
      timeLimit: null,
      startedAt: null,
    }
  );
}

export async function setRevisionState(state: RevisionSessionState): Promise<void> {
  await storage.setItem(REVISION_KEY, state);
}

export async function clearRevisionState(): Promise<void> {
  await storage.removeItem(REVISION_KEY);
}

export async function getPendingNote(): Promise<PendingNote | null> {
  return await storage.getItem<PendingNote>(PENDING_NOTE_KEY);
}

export async function setPendingNote(note: PendingNote): Promise<void> {
  await storage.setItem(PENDING_NOTE_KEY, note);
}

export async function clearPendingNote(): Promise<void> {
  await storage.removeItem(PENDING_NOTE_KEY);
}
