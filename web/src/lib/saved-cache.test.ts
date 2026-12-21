import { QueryClient } from '@tanstack/react-query';
import { persistQueryClient, type PersistedClient } from '@tanstack/react-query-persist-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSavedCache, SAVED_CACHE_KEY, SAVED_CACHE_MAX_AGE, SAVED_ROOTS, shouldSaveQuery } from './saved-cache';

function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

const client = (stamp = 1): PersistedClient => ({ timestamp: stamp, buster: 'v1', clientState: { mutations: [], queries: [] } });
const saved = (owner: string, stamp = 1) => JSON.stringify({ owner, client: client(stamp) });

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('createSavedCache', () => {
  it('同一個帳號：讀得回上次存的資料', async () => {
    const storage = fakeStorage({ [SAVED_CACHE_KEY]: saved('user-a', 7) });
    const cache = createSavedCache({ storage: () => storage, getOwner: async () => 'user-a' });
    expect(await cache.restoreClient()).toEqual(client(7));
  });

  it('換了帳號：不回傳別人的資料，而且刪掉', async () => {
    const storage = fakeStorage({ [SAVED_CACHE_KEY]: saved('user-a') });
    const cache = createSavedCache({ storage: () => storage, getOwner: async () => 'user-b' });
    expect(await cache.restoreClient()).toBeUndefined();
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
  });

  it('沒登入：不回傳資料，而且刪掉', async () => {
    const storage = fakeStorage({ [SAVED_CACHE_KEY]: saved('user-a') });
    const cache = createSavedCache({ storage: () => storage, getOwner: async () => null });
    expect(await cache.restoreClient()).toBeUndefined();
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
  });

  it('一時查不到登入狀態（離線、逾時）：這次不用也不寫，但暫存留著', async () => {
    const storage = fakeStorage({ [SAVED_CACHE_KEY]: saved('user-a', 7) });
    const cache = createSavedCache({ storage: () => storage, getOwner: () => Promise.reject(new Error('offline')) });
    expect(await cache.restoreClient()).toBeUndefined();
    cache.persistClient(client(9));
    await vi.runAllTimersAsync();
    expect(JSON.parse(storage.items.get(SAVED_CACHE_KEY)!)).toEqual({ owner: 'user-a', client: client(7) });
  });

  it('在別的分頁登出了：這個分頁不會把資料寫回去，舊的也刪掉', async () => {
    const storage = fakeStorage({ [SAVED_CACHE_KEY]: saved('user-a') });
    let signedIn: string | null = 'user-a';
    const cache = createSavedCache({ storage: () => storage, getOwner: async () => signedIn });
    await cache.restoreClient();
    signedIn = null;
    cache.persistClient(client(2));
    await vi.runAllTimersAsync();
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
    // 之後的變動也不再寫
    cache.persistClient(client(3));
    await vi.runAllTimersAsync();
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
  });

  it('別的分頁換成另一個帳號：不會用舊帳號的名義寫入', async () => {
    const storage = fakeStorage();
    let signedIn = 'user-a';
    const cache = createSavedCache({ storage: () => storage, getOwner: async () => signedIn });
    await cache.restoreClient();
    signedIn = 'user-b';
    cache.persistClient(client(2));
    await vi.runAllTimersAsync();
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
  });

  it('內容壞掉：當作沒有，而且刪掉', async () => {
    const storage = fakeStorage({ [SAVED_CACHE_KEY]: '{壞掉' });
    const cache = createSavedCache({ storage: () => storage, getOwner: async () => 'user-a' });
    expect(await cache.restoreClient()).toBeUndefined();
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
  });

  it('還沒比對過帳號就不寫入', async () => {
    const storage = fakeStorage();
    const cache = createSavedCache({ storage: () => storage, getOwner: async () => 'user-a' });
    cache.persistClient(client());
    await vi.runAllTimersAsync();
    expect(storage.items.size).toBe(0);
  });

  it('連續變動只寫最後一份，並標上帳號', async () => {
    const storage = fakeStorage();
    const cache = createSavedCache({ storage: () => storage, getOwner: async () => 'user-a' });
    await cache.restoreClient();
    cache.persistClient(client(1));
    cache.persistClient(client(2));
    expect(storage.items.size).toBe(0);
    await vi.runAllTimersAsync();
    expect(JSON.parse(storage.items.get(SAVED_CACHE_KEY)!)).toEqual({ owner: 'user-a', client: client(2) });
  });

  it('登出（forget）：刪掉暫存，還沒寫的、之後才來的都不會再寫', async () => {
    const storage = fakeStorage({ [SAVED_CACHE_KEY]: saved('user-a') });
    const cache = createSavedCache({ storage: () => storage, getOwner: async () => 'user-a' });
    await cache.restoreClient();
    cache.persistClient(client(2));
    cache.forget();
    cache.persistClient(client(3));
    await vi.runAllTimersAsync();
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
  });

  it('暫存過期被清掉（removeClient）：帳號沒變，之後的新資料照常存', async () => {
    const storage = fakeStorage({ [SAVED_CACHE_KEY]: saved('user-a') });
    const cache = createSavedCache({ storage: () => storage, getOwner: async () => 'user-a' });
    await cache.restoreClient();
    cache.removeClient();
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
    cache.persistClient(client(5));
    await vi.runAllTimersAsync();
    expect(JSON.parse(storage.items.get(SAVED_CACHE_KEY)!)).toEqual({ owner: 'user-a', client: client(5) });
  });

  it('寫不進去（空間不夠）：連舊的一起刪掉，不留半份', async () => {
    const storage = fakeStorage({ [SAVED_CACHE_KEY]: saved('user-a') });
    const full = { ...storage, setItem: () => { throw new Error('QuotaExceededError'); } };
    const cache = createSavedCache({ storage: () => full, getOwner: async () => 'user-a' });
    await cache.restoreClient();
    cache.persistClient(client(2));
    await vi.runAllTimersAsync();
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
  });
});

describe('shouldSaveQuery', () => {
  const query = (root: string, status: 'success' | 'pending' | 'error') =>
    ({ queryKey: [root, 'x'], state: { status } }) as unknown as Parameters<typeof shouldSaveQuery>[0];

  it('名單內、讀成功的才記', () => {
    expect(shouldSaveQuery(query('transactions', 'success'))).toBe(true);
    expect(shouldSaveQuery(query('accounts', 'success'))).toBe(true);
  });

  it('還在讀或讀失敗的不記', () => {
    expect(shouldSaveQuery(query('transactions', 'pending'))).toBe(false);
    expect(shouldSaveQuery(query('transactions', 'error'))).toBe(false);
  });

  it('年度回顧用的整年交易、整年存錢紀錄不記（量太大）', () => {
    const sub = (key: unknown[]) => ({ queryKey: key, state: { status: 'success' } }) as unknown as Parameters<typeof shouldSaveQuery>[0];
    expect(shouldSaveQuery(sub(['transactions', 'year', 2026]))).toBe(false);
    expect(shouldSaveQuery(sub(['goals', 'until', 2026]))).toBe(false);
    expect(shouldSaveQuery(sub(['transactions', 'activity']))).toBe(true);
    expect(shouldSaveQuery(sub(['goals', 'deposits', 'g1']))).toBe(true);
  });

  it('登入者資訊、備份、Google 狀態、收據、朋友的分享頁不記', () => {
    for (const root of ['user', 'backupSnapshot', 'google', 'receipt', 'public-split', 'wrapped-ai', 'fx']) {
      expect(shouldSaveQuery(query(root, 'success'))).toBe(false);
    }
  });
});

// 接上真的查詢快取，模擬「讀到資料 → 關掉 App → 再打開」
describe('搭配 React Query', () => {
  const options = (queryClient: QueryClient, storage: ReturnType<typeof fakeStorage>, owner: string | null) => ({
    queryClient,
    persister: createSavedCache({ storage: () => storage, getOwner: async () => owner }),
    maxAge: SAVED_CACHE_MAX_AGE,
    buster: 'v1',
    dehydrateOptions: { shouldDehydrateQuery: shouldSaveQuery },
  });
  // 跟 Providers 一樣：只對會記住的資料把 gcTime 拉長
  const newClient = () => {
    const queryClient = new QueryClient();
    for (const root of SAVED_ROOTS) queryClient.setQueryDefaults([root], { gcTime: SAVED_CACHE_MAX_AGE });
    return queryClient;
  };

  async function firstVisit(storage: ReturnType<typeof fakeStorage>) {
    const queryClient = newClient();
    const [unsubscribe, restored] = persistQueryClient(options(queryClient, storage, 'user-a'));
    await restored;
    queryClient.setQueryData(['transactions'], [{ id: 't1', amount: 260 }]);
    queryClient.setQueryData(['user'], { email: 'someone@example.com' });
    // 只往前走到寫入完成；不能把計時器全部跑完，那會連「7 天後清掉沒人用的資料」也一起跑
    await vi.advanceTimersByTimeAsync(1500);
    unsubscribe();
  }

  it('再打開時不用等伺服器，上次的交易已經在；登入者資訊沒被存下來', async () => {
    const storage = fakeStorage();
    await firstVisit(storage);
    expect(storage.items.get(SAVED_CACHE_KEY)).toContain('t1');
    expect(storage.items.get(SAVED_CACHE_KEY)).not.toContain('someone@example.com');

    const reopened = newClient();
    const [unsubscribe, restored] = persistQueryClient(options(reopened, storage, 'user-a'));
    await restored;
    expect(reopened.getQueryData(['transactions'])).toEqual([{ id: 't1', amount: 260 }]);
    expect(reopened.getQueryData(['user'])).toBeUndefined();

    // 讀回來的資料還沒有畫面在用，過了預設的 5 分鐘也不能被清掉
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    expect(reopened.getQueryData(['transactions'])).toEqual([{ id: 't1', amount: 260 }]);
    unsubscribe();
  });

  it('登出（先清掉記憶體裡的資料，再 forget）：手機上不留任何東西', async () => {
    const storage = fakeStorage();
    const queryClient = newClient();
    const opts = options(queryClient, storage, 'user-a');
    const [unsubscribe, restored] = persistQueryClient(opts);
    await restored;
    queryClient.setQueryData(['transactions'], [{ id: 't1', amount: 260 }]);
    await vi.advanceTimersByTimeAsync(1500);
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(true);

    // 跟 SettingsScreen 的 signOut 同樣的順序
    queryClient.clear();
    opts.persister.forget();
    await vi.advanceTimersByTimeAsync(1500);
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
    unsubscribe();
  });

  it('換另一個帳號打開：看不到上一個人的交易', async () => {
    const storage = fakeStorage();
    await firstVisit(storage);

    const reopened = newClient();
    const [unsubscribe, restored] = persistQueryClient(options(reopened, storage, 'user-b'));
    await restored;
    expect(reopened.getQueryData(['transactions'])).toBeUndefined();
    expect(storage.items.has(SAVED_CACHE_KEY)).toBe(false);
    unsubscribe();
  });

  it('超過保存期限：不使用舊資料', async () => {
    const storage = fakeStorage();
    await firstVisit(storage);
    vi.setSystemTime(Date.now() + SAVED_CACHE_MAX_AGE + 60_000);

    const reopened = newClient();
    const [unsubscribe, restored] = persistQueryClient(options(reopened, storage, 'user-a'));
    await restored;
    expect(reopened.getQueryData(['transactions'])).toBeUndefined();

    // 舊的丟掉後，這次讀到的新資料要存得進去
    reopened.setQueryData(['transactions'], [{ id: 't2', amount: 90 }]);
    await vi.advanceTimersByTimeAsync(1500);
    expect(storage.items.get(SAVED_CACHE_KEY)).toContain('t2');
    unsubscribe();
  });
});
