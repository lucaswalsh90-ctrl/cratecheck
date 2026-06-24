import { nanoid } from "nanoid";

// Data layer with two interchangeable backends behind one interface:
//  - MemoryStore: zero-setup, used for local dev + verification (resets on restart).
//  - PgStore: Postgres (Neon/Supabase) for production, enabled when DATABASE_URL is set.
// The app logic + UI are verified against MemoryStore; PgStore mirrors the same ops.

export interface User {
  id: string;
  email: string;
  plan: "free" | "pro";
  stripeCustomerId: string | null;
  currentPeriodEnd: number | null;
  createdAt: number;
}

export interface CrateItem {
  id: string;
  userId: string;
  releaseId: number;
  artist: string;
  title: string;
  thumb: string | null;
  currency: string;
  createdAt: number;
  firstValue: number | null;
  latestValue: number | null;
}

export interface Snapshot {
  crateItemId: string;
  value: number;
  capturedAt: number;
}

export interface Alert {
  id: string;
  userId: string;
  crateItemId: string;
  artist: string;
  title: string;
  kind: "drop" | "spike";
  oldValue: number;
  newValue: number;
  pct: number;
  createdAt: number;
  read: boolean;
}

export interface SaveItemInput {
  releaseId: number;
  artist: string;
  title: string;
  thumb: string | null;
  value: number | null;
  currency: string;
}

export interface Store {
  getOrCreateUser(email: string): Promise<User>;
  getUserById(id: string): Promise<User | null>;
  getUserByStripeCustomer(cid: string): Promise<User | null>;
  setStripeCustomer(userId: string, cid: string): Promise<void>;
  setSubscription(userId: string, plan: "free" | "pro", currentPeriodEnd: number | null): Promise<void>;
  saveCrateItem(userId: string, data: SaveItemInput): Promise<CrateItem>;
  listCrateItems(userId: string): Promise<CrateItem[]>;
  deleteCrateItem(userId: string, itemId: string): Promise<void>;
  addSnapshot(crateItemId: string, value: number, at?: number): Promise<void>;
  getSnapshots(crateItemId: string): Promise<Snapshot[]>;
  allItems(): Promise<CrateItem[]>;
  createAlert(a: Omit<Alert, "id" | "createdAt" | "read">): Promise<void>;
  listAlerts(userId: string): Promise<Alert[]>;
  markAlertsRead(userId: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// MemoryStore
// ---------------------------------------------------------------------------
class MemoryStore implements Store {
  users: User[] = [];
  items: CrateItem[] = [];
  snaps: Snapshot[] = [];
  alerts: Alert[] = [];

  async getOrCreateUser(email: string): Promise<User> {
    const e = email.toLowerCase().trim();
    let u = this.users.find((x) => x.email === e);
    if (!u) {
      u = {
        id: nanoid(12),
        email: e,
        plan: "free",
        stripeCustomerId: null,
        currentPeriodEnd: null,
        createdAt: Date.now(),
      };
      this.users.push(u);
    }
    return u;
  }
  async getUserById(id: string) {
    return this.users.find((u) => u.id === id) ?? null;
  }
  async getUserByStripeCustomer(cid: string) {
    return this.users.find((u) => u.stripeCustomerId === cid) ?? null;
  }
  async setStripeCustomer(userId: string, cid: string) {
    const u = await this.getUserById(userId);
    if (u) u.stripeCustomerId = cid;
  }
  async setSubscription(userId: string, plan: "free" | "pro", cpe: number | null) {
    const u = await this.getUserById(userId);
    if (u) {
      u.plan = plan;
      u.currentPeriodEnd = cpe;
    }
  }
  async saveCrateItem(userId: string, data: SaveItemInput): Promise<CrateItem> {
    let item = this.items.find((i) => i.userId === userId && i.releaseId === data.releaseId);
    if (!item) {
      item = {
        id: nanoid(12),
        userId,
        releaseId: data.releaseId,
        artist: data.artist,
        title: data.title,
        thumb: data.thumb,
        currency: data.currency,
        createdAt: Date.now(),
        firstValue: data.value,
        latestValue: data.value,
      };
      this.items.push(item);
    }
    if (data.value != null) await this.addSnapshot(item.id, data.value);
    return this.hydrate(item);
  }
  async listCrateItems(userId: string) {
    return this.items.filter((i) => i.userId === userId).map((i) => this.hydrate(i));
  }
  async deleteCrateItem(userId: string, itemId: string) {
    this.items = this.items.filter((i) => !(i.id === itemId && i.userId === userId));
    this.snaps = this.snaps.filter((s) => s.crateItemId !== itemId);
  }
  async addSnapshot(crateItemId: string, value: number, at = Date.now()) {
    this.snaps.push({ crateItemId, value, capturedAt: at });
  }
  async getSnapshots(crateItemId: string) {
    return this.snaps
      .filter((s) => s.crateItemId === crateItemId)
      .sort((a, b) => a.capturedAt - b.capturedAt);
  }
  async allItems() {
    return this.items.map((i) => this.hydrate(i));
  }
  async createAlert(a: Omit<Alert, "id" | "createdAt" | "read">) {
    this.alerts.push({ ...a, id: nanoid(12), createdAt: Date.now(), read: false });
  }
  async listAlerts(userId: string) {
    return this.alerts
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.createdAt - a.createdAt);
  }
  async markAlertsRead(userId: string) {
    this.alerts.forEach((a) => {
      if (a.userId === userId) a.read = true;
    });
  }
  private hydrate(item: CrateItem): CrateItem {
    const s = this.snaps
      .filter((x) => x.crateItemId === item.id)
      .sort((a, b) => a.capturedAt - b.capturedAt);
    return {
      ...item,
      firstValue: s[0]?.value ?? item.firstValue,
      latestValue: s[s.length - 1]?.value ?? item.latestValue,
    };
  }
}

// ---------------------------------------------------------------------------
// PgStore (production) — see SETUP-PRO.md. Uses postgres.js over DATABASE_URL.
// ---------------------------------------------------------------------------
import postgres from "postgres";

class PgStore implements Store {
  private sql: ReturnType<typeof postgres>;
  private ready: Promise<void>;
  constructor(url: string) {
    this.sql = postgres(url, { ssl: "require" });
    this.ready = this.migrate();
  }
  private async migrate() {
    const sql = this.sql;
    await sql`CREATE TABLE IF NOT EXISTS users (
      id text PRIMARY KEY, email text UNIQUE NOT NULL, plan text NOT NULL DEFAULT 'free',
      stripe_customer_id text, current_period_end bigint, created_at bigint NOT NULL)`;
    await sql`CREATE TABLE IF NOT EXISTS crate_items (
      id text PRIMARY KEY, user_id text NOT NULL, release_id bigint NOT NULL,
      artist text, title text, thumb text, currency text, created_at bigint NOT NULL,
      UNIQUE(user_id, release_id))`;
    await sql`CREATE TABLE IF NOT EXISTS snapshots (
      crate_item_id text NOT NULL, value double precision NOT NULL, captured_at bigint NOT NULL)`;
    await sql`CREATE TABLE IF NOT EXISTS alerts (
      id text PRIMARY KEY, user_id text NOT NULL, crate_item_id text, artist text, title text,
      kind text, old_value double precision, new_value double precision, pct double precision,
      created_at bigint NOT NULL, read boolean NOT NULL DEFAULT false)`;
  }
  private async hydrate(row: Record<string, unknown>): Promise<CrateItem> {
    const snaps = await this.getSnapshots(row.id as string);
    return {
      id: row.id as string,
      userId: row.user_id as string,
      releaseId: Number(row.release_id),
      artist: (row.artist as string) ?? "",
      title: (row.title as string) ?? "",
      thumb: (row.thumb as string) ?? null,
      currency: (row.currency as string) ?? "USD",
      createdAt: Number(row.created_at),
      firstValue: snaps[0]?.value ?? null,
      latestValue: snaps[snaps.length - 1]?.value ?? null,
    };
  }
  async getOrCreateUser(email: string): Promise<User> {
    await this.ready;
    const e = email.toLowerCase().trim();
    const rows = await this.sql`SELECT * FROM users WHERE email = ${e}`;
    if (rows[0]) return this.mapUser(rows[0]);
    const id = nanoid(12);
    await this.sql`INSERT INTO users (id, email, plan, created_at)
      VALUES (${id}, ${e}, 'free', ${Date.now()})`;
    return { id, email: e, plan: "free", stripeCustomerId: null, currentPeriodEnd: null, createdAt: Date.now() };
  }
  async getUserById(id: string) {
    await this.ready;
    const r = await this.sql`SELECT * FROM users WHERE id = ${id}`;
    return r[0] ? this.mapUser(r[0]) : null;
  }
  async getUserByStripeCustomer(cid: string) {
    await this.ready;
    const r = await this.sql`SELECT * FROM users WHERE stripe_customer_id = ${cid}`;
    return r[0] ? this.mapUser(r[0]) : null;
  }
  async setStripeCustomer(userId: string, cid: string) {
    await this.sql`UPDATE users SET stripe_customer_id = ${cid} WHERE id = ${userId}`;
  }
  async setSubscription(userId: string, plan: "free" | "pro", cpe: number | null) {
    await this.sql`UPDATE users SET plan = ${plan}, current_period_end = ${cpe} WHERE id = ${userId}`;
  }
  async saveCrateItem(userId: string, data: SaveItemInput): Promise<CrateItem> {
    await this.ready;
    const existing = await this.sql`SELECT * FROM crate_items WHERE user_id = ${userId} AND release_id = ${data.releaseId}`;
    let id: string;
    if (existing[0]) {
      id = existing[0].id as string;
    } else {
      id = nanoid(12);
      await this.sql`INSERT INTO crate_items (id, user_id, release_id, artist, title, thumb, currency, created_at)
        VALUES (${id}, ${userId}, ${data.releaseId}, ${data.artist}, ${data.title}, ${data.thumb}, ${data.currency}, ${Date.now()})`;
    }
    if (data.value != null) await this.addSnapshot(id, data.value);
    const row = (await this.sql`SELECT * FROM crate_items WHERE id = ${id}`)[0];
    return this.hydrate(row);
  }
  async listCrateItems(userId: string) {
    await this.ready;
    const rows = await this.sql`SELECT * FROM crate_items WHERE user_id = ${userId} ORDER BY created_at DESC`;
    return Promise.all(rows.map((r) => this.hydrate(r)));
  }
  async deleteCrateItem(userId: string, itemId: string) {
    await this.sql`DELETE FROM snapshots WHERE crate_item_id = ${itemId}`;
    await this.sql`DELETE FROM crate_items WHERE id = ${itemId} AND user_id = ${userId}`;
  }
  async addSnapshot(crateItemId: string, value: number, at = Date.now()) {
    await this.sql`INSERT INTO snapshots (crate_item_id, value, captured_at) VALUES (${crateItemId}, ${value}, ${at})`;
  }
  async getSnapshots(crateItemId: string) {
    const rows = await this.sql`SELECT * FROM snapshots WHERE crate_item_id = ${crateItemId} ORDER BY captured_at ASC`;
    return rows.map((r) => ({ crateItemId, value: Number(r.value), capturedAt: Number(r.captured_at) }));
  }
  async allItems() {
    await this.ready;
    const rows = await this.sql`SELECT * FROM crate_items`;
    return Promise.all(rows.map((r) => this.hydrate(r)));
  }
  async createAlert(a: Omit<Alert, "id" | "createdAt" | "read">) {
    await this.sql`INSERT INTO alerts (id, user_id, crate_item_id, artist, title, kind, old_value, new_value, pct, created_at, read)
      VALUES (${nanoid(12)}, ${a.userId}, ${a.crateItemId}, ${a.artist}, ${a.title}, ${a.kind}, ${a.oldValue}, ${a.newValue}, ${a.pct}, ${Date.now()}, false)`;
  }
  async listAlerts(userId: string) {
    const rows = await this.sql`SELECT * FROM alerts WHERE user_id = ${userId} ORDER BY created_at DESC`;
    return rows.map((r) => ({
      id: r.id as string, userId, crateItemId: r.crate_item_id as string,
      artist: r.artist as string, title: r.title as string, kind: r.kind as "drop" | "spike",
      oldValue: Number(r.old_value), newValue: Number(r.new_value), pct: Number(r.pct),
      createdAt: Number(r.created_at), read: r.read as boolean,
    }));
  }
  async markAlertsRead(userId: string) {
    await this.sql`UPDATE alerts SET read = true WHERE user_id = ${userId}`;
  }
  private mapUser(r: Record<string, unknown>): User {
    return {
      id: r.id as string, email: r.email as string, plan: (r.plan as "free" | "pro") ?? "free",
      stripeCustomerId: (r.stripe_customer_id as string) ?? null,
      currentPeriodEnd: r.current_period_end != null ? Number(r.current_period_end) : null,
      createdAt: Number(r.created_at),
    };
  }
}

// Singleton store (survives within a warm serverless instance).
const g = globalThis as unknown as { __ccStore?: Store };
export const store: Store =
  g.__ccStore ??
  (g.__ccStore = process.env.DATABASE_URL
    ? new PgStore(process.env.DATABASE_URL)
    : new MemoryStore());

export const usingMemoryStore = !process.env.DATABASE_URL;
