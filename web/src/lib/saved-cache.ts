import type { Query } from '@tanstack/react-query';
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';

/**
 * 把上次讀到的資料記在這支手機上：下次打開先顯示上次的內容，背景再向伺服器更新，不用每次都等載入。
 *
 * 規則
 * 1. 暫存標著是哪個帳號的。打開時先確認目前登入的是同一個帳號，不是就丟掉，不會把別人的帳顯示出來。
 * 2. 登出時整份刪掉，之後也不再寫入（SettingsScreen 的 signOut 會呼叫 forget）。
 *    每次寫入前還會再確認一次登入的帳號：在別的分頁登出、或登入過期之後，這個分頁不會把資料又寫回去。
 * 3. 只是顯示用的副本：伺服器上的資料仍由 Supabase 的 RLS 保護，暫存被改也改不到真正的帳。
 */

/** localStorage 的 key；資料格式有不相容的改變時換掉後面的版本號 */
export const SAVED_CACHE_KEY = 'monee-saved-cache-v1';
/** 暫存最多留幾天，超過就不用（7 天） */
export const SAVED_CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
/** 寫入的間隔：資料連續變動時，最多每秒寫一次 */
const WRITE_DELAY = 1000;

/** 要記住的資料（query key 的第一段）。登入者資訊、整份備份、Google 連結狀態、收據圖片網址不記 */
export const SAVED_ROOTS = ['accounts', 'transactions', 'profile', 'budgets', 'split', 'categories', 'recurring', 'goals'] as const;
const savedRoots = new Set<string>(SAVED_ROOTS);
/** 名單內但不記的（query key 的第二段）：年度回顧用的整年交易、整年存錢紀錄，量大又不是每天會看，
 *  記了容易把 localStorage 塞滿（約 5MB），一塞滿整份暫存都寫不進去 */
const SKIPPED_PARTS = new Set(['year', 'until']);

/** 這筆資料要不要記住：讀成功、在名單內、不是整年份的大資料 */
export function shouldSaveQuery(query: Pick<Query, 'queryKey' | 'state'>): boolean {
  const [root, part] = query.queryKey;
  return query.state.status === 'success' && savedRoots.has(String(root)) && !SKIPPED_PARTS.has(String(part));
}

interface SavedCache {
  owner: string;
  client: PersistedClient;
}

type CacheStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SavedCacheOptions {
  /** 延後到真的要用時才拿，伺服器上沒有 localStorage */
  storage: () => CacheStorage;
  /** 目前登入的帳號 id；沒登入回 null */
  getOwner: () => Promise<string | null>;
}

export interface SavedCachePersister extends Persister {
  /** 登出時用：刪掉暫存，而且在下次重新比對帳號之前都不再寫入 */
  forget: () => void;
}

export function createSavedCache({ storage, getOwner }: SavedCacheOptions): SavedCachePersister {
  let owner: string | null = null;
  let pending: PersistedClient | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const remove = () => {
    try {
      storage().removeItem(SAVED_CACHE_KEY);
    } catch {
      // 讀寫不了 localStorage（例如無痕模式）就當作沒有暫存
    }
  };

  // 丟掉現有的暫存和還沒寫進去的那份。暫存過期或格式換版時 React Query 會自己呼叫 removeClient，
  // 這時帳號沒變，之後讀到的新資料要照常存，所以這裡不動 owner。
  const discard = () => {
    pending = null;
    clearTimeout(timer);
    timer = undefined;
    remove();
  };

  const write = () => {
    timer = undefined;
    const expected = owner;
    const client = pending;
    pending = null;
    if (!expected || !client) return;
    // 寫入前再確認一次現在登入的是誰：可能已經在別的分頁登出，或登入過期了
    getOwner().then(
      (current) => {
        if (owner !== expected) return; // 等待的這段時間裡，這個分頁自己登出了
        if (current !== expected) {
          owner = null;
          discard();
          return;
        }
        try {
          const value: SavedCache = { owner: expected, client };
          storage().setItem(SAVED_CACHE_KEY, JSON.stringify(value));
        } catch {
          // 空間不夠或寫不進去：寧可不留，也不要留下半份舊資料
          remove();
        }
      },
      () => {
        // 一時查不到登入狀態（例如離線）：這次不寫，原本的暫存留著
      },
    );
  };

  return {
    persistClient(client) {
      // 還不知道是誰的資料（還沒比對過帳號，或已經登出）就不寫
      if (!owner) return;
      pending = client;
      timer ??= setTimeout(write, WRITE_DELAY);
    },

    async restoreClient() {
      try {
        owner = await getOwner();
      } catch {
        // 一時查不到登入狀態（離線、逾時）：這次不用暫存也不寫，但不刪，下次查得到再比對
        owner = null;
        return undefined;
      }
      if (!owner) {
        remove();
        return undefined;
      }
      try {
        const raw = storage().getItem(SAVED_CACHE_KEY);
        if (!raw) return undefined;
        const saved = JSON.parse(raw) as Partial<SavedCache>;
        if (saved.owner === owner && saved.client) return saved.client;
      } catch {
        // 內容壞掉，往下刪掉
      }
      remove();
      return undefined;
    },

    removeClient: discard,

    forget() {
      owner = null;
      discard();
    },
  };
}
