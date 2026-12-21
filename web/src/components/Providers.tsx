'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import type { ReactNode } from 'react';
import { isDemo } from '@/lib/demo';
import { SAVED_CACHE_MAX_AGE, SAVED_ROOTS, shouldSaveQuery } from '@/lib/saved-cache';
import { savedCache } from '@/lib/saved-cache-browser';
import { useWheelPills } from '@/lib/wheel-pills';

let browserQueryClient: QueryClient | undefined;

function getQueryClient() {
  // 伺服器每次請求各自一份，瀏覽器共用一份
  if (typeof window === 'undefined') return new QueryClient();
  if (!browserQueryClient) {
    browserQueryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
    });
    // 會記在手機上的資料，gcTime 要跟暫存留存的時間一樣長，不然讀回來的舊資料會馬上被當成過期丟掉。
    // 只對這幾種設定；登入者資訊、收據網址這些不記的，照預設 5 分鐘沒人用就從記憶體清掉
    for (const root of SAVED_ROOTS) browserQueryClient.setQueryDefaults([root], { gcTime: SAVED_CACHE_MAX_AGE });
  }
  return browserQueryClient;
}

// 資料格式有不相容的改變時換掉 buster，舊的暫存就不會被讀進來
const PERSIST_OPTIONS = {
  persister: savedCache,
  maxAge: SAVED_CACHE_MAX_AGE,
  buster: 'v1',
  dehydrateOptions: { shouldDehydrateQuery: shouldSaveQuery },
};

/**
 * persist：把讀到的資料記在這支手機上，下次打開先顯示上次的內容、背景再更新（見 lib/saved-cache.ts）。
 * 只給登入後的頁面用；朋友的分帳分享頁、示範模式不記。
 */
export function Providers({ children, persist = false }: { children: ReactNode; persist?: boolean }) {
  useWheelPills();
  const client = getQueryClient();
  if (persist && !isDemo) {
    return <PersistQueryClientProvider client={client} persistOptions={PERSIST_OPTIONS}>{children}</PersistQueryClientProvider>;
  }
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
