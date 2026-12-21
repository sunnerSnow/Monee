import { createSavedCache } from './saved-cache';
import { createClient } from './supabase/client';

/** 查登入狀態最多等多久。登入快過期時 Supabase 會先連網路換新的憑證，網路很慢或離線時不能讓整個畫面卡著等 */
const OWNER_TIMEOUT = 3000;

/**
 * 這支手機上的資料暫存（見 saved-cache.ts）。整個 App 共用這一份：Providers 用它存取，登出時用它刪除。
 * 帳號 id 從瀏覽器裡的登入狀態讀，只拿來標記「這份暫存是誰的」，不拿來判斷權限。
 */
export const savedCache = createSavedCache({
  storage: () => localStorage,
  getOwner: () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('查登入狀態逾時')), OWNER_TIMEOUT);
    });
    const owner = createClient().auth.getSession().then(({ data }) => data.session?.user.id ?? null);
    return Promise.race([owner, timeout]).finally(() => clearTimeout(timer));
  },
});
