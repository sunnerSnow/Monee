/* eslint-disable @next/next/no-img-element -- 這頁的圖會被 GSAP 直接做位移和縮放，用原生 img 才不會多一層包裝 */
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Award, Calculator, Camera, CloudUpload, DatabaseBackup, Download, FileSpreadsheet, Flame,
  Luggage, Menu, Mic, PiggyBank, Repeat, Users, Utensils, Wallet,
} from 'lucide-react';
import { BubbleLogo } from '@/components/ui';
import { AboutMotion } from './AboutMotion';
import './about.css';

export const metadata: Metadata = {
  title: '說一句話，帳就記好了',
  description: 'Monee 是加到手機主畫面就能用的記帳網頁：說一句、拍收據或自己按，每天告訴你今天還能花多少。',
};

// 有動畫時先把要進場的元素藏起來，避免閃一下；動畫程式 2.5 秒內沒接手就自動全部顯示。
// 使用者要求減少動態效果時什麼都不做。（AboutMotion 接手後會把 data-motion 改成 on）
const preHideScript = `(function(){var r=document.currentScript.parentElement;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;r.setAttribute("data-motion","pending");setTimeout(function(){if(r.getAttribute("data-motion")==="pending")r.removeAttribute("data-motion")},2500)})()`;

const SECTIONS = [
  ['#entry', '怎麼記'],
  ['#day', '畫面'],
  ['#features', '功能'],
  ['#keepers', '戰隊'],
  ['#data', '資料'],
] as const;

const SectionLinks = () => SECTIONS.map(([href, label]) => <a key={href} href={href}>{label}</a>);

const SHOTS = [
  { src: 'home', alt: '首頁：今天花了多少、今日額度和本月結餘', title: '今日額度', text: '今天花了多少、還能花多少，一打開就看到。' },
  { src: 'reports', alt: '報表：各分類支出和每月趨勢', title: '報表', text: '每月收支、各分類花多少、跟預算差多少。' },
  { src: 'trip', alt: '旅程：外幣花費和旅程預算', title: '旅程', text: '出國記外幣，有自己的預算，可以不算進每月預算。' },
  { src: 'characters', alt: '外觀設定：三個角色任選', title: '挑一個角色', text: '三個角色任選，App 圖示會跟著換。' },
  { src: 'home-light', alt: '淺色模式的首頁', title: '深色、淺色', text: '預設深色，也有奶油紙的淺色。金額可以一鍵隱藏。' },
];

const FEATURES = [
  { Icon: Users, color: 'pink', title: '分帳', text: '誰先付都能記，自動算出最少的轉帳。朋友不用註冊，點分享連結就能看帳、說已付款。' },
  { Icon: Luggage, color: 'blue', title: '旅程', text: '有日期、外幣和匯率，還有這趟旅程自己的預算。' },
  { Icon: Repeat, color: 'purple', title: '固定收支', text: '房租、訂閱、薪水到了日子自動記下，或在首頁問你要不要記。' },
  { Icon: PiggyBank, color: 'orange', title: '存錢目標', text: '日本旅行、新手機、緊急預備金，各記各的進度，不動帳戶餘額。' },
  { Icon: Flame, color: 'red', title: '連續記帳', text: '連續幾天一眼看到，沒花錢的日子蓋無消費章，滿 7、30、100、365 天拿徽章。' },
  { Icon: Wallet, color: 'green', title: '帳戶與資產', text: '現金、銀行、信用卡、投資帳戶放一起，淨資產一眼看清楚。' },
  { Icon: Award, color: 'yellow', title: '年度回顧', text: '12 月解鎖：花最多的地方、最省的月份、最常買的，一張一張看完還能存成圖片。' },
];

const KEEPERS = [
  ['boss', '錢錢老大', '隊長'],
  ['coin-kid', '硬幣小子', '記帳'],
  ['wallet-bro', '錢包兄弟', '預算'],
  ['piggy', '豬撲滿', '存錢'],
  ['receipt', '收據妹', '收據'],
  ['card', '卡卡', '帳戶'],
] as const;

const DATA = [
  { Icon: FileSpreadsheet, title: '匯出到 Google Sheets', text: '明細直接變成試算表。' },
  { Icon: Download, title: '下載 CSV', text: '想用別的工具算也可以。' },
  { Icon: DatabaseBackup, title: '備份與還原', text: '下載一份備份檔，需要時整個還原。' },
  { Icon: CloudUpload, title: 'Google 雲端同步', text: '收據照年、月放進 Drive，每年一份年度帳本自動更新。' },
];

/** 標語帶的一行：文字和公仔頭像交錯，純裝飾 */
function BandLine({ text, mascots, direction, alt = false }: { text: string; mascots: [string, string]; direction: -1 | 1; alt?: boolean }) {
  return (
    <p className={`ab-band-line${alt ? ' ab-band-line-b' : ''}`} data-band={direction}>
      {text} <img src={`/about/${mascots[0]}.png`} alt="" width={512} height={512} loading="lazy" /> {text}{' '}
      <img src={`/about/${mascots[1]}.png`} alt="" width={512} height={512} loading="lazy" /> {text}{' '}
      <img src={`/about/${mascots[0]}.png`} alt="" width={512} height={512} loading="lazy" /> {text}
    </p>
  );
}

/** Monee 介紹頁：不用登入就看得到。內容是靜態的，動畫由 AboutMotion 另外加上去 */
export default function AboutPage() {
  return (
    <div className="ab-root" id="ab-root" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: preHideScript }} />
      <a className="ab-skip" href="#ab-main">跳到主要內容</a>

      <header className="ab-nav">
        <a className="ab-logo" href="#top" aria-label="Monee 回到最上面"><BubbleLogo className="text-[30px]" /></a>
        <nav className="ab-nav-links" aria-label="頁面段落"><SectionLinks /></nav>
        <Link className="ab-btn ab-btn-sm" href="/">打開 Monee</Link>
        <details className="ab-nav-menu">
          <summary aria-label="選單"><Menu className="ab-icon" aria-hidden /></summary>
          <nav aria-label="頁面段落（手機）"><SectionLinks /></nav>
        </details>
      </header>

      <main id="ab-main" className="ab-main">
        {/* 首屏 */}
        <section className="ab-hero" id="top">
          <div>
            <h1 className="ab-hero-title" data-split>說一句話，帳就記好了</h1>
            <p className="ab-hero-lead">Monee 是加到手機主畫面就能用的記帳網頁。說一句、拍張收據或自己按，每天告訴你今天還能花多少。</p>
            <div className="ab-hero-actions">
              <Link className="ab-btn" href="/">打開 Monee</Link>
              <a className="ab-btn ab-btn-ghost" href="#entry">看看怎麼記</a>
            </div>
          </div>

          <div className="ab-hero-stage" data-stage>
            <div className="ab-phone ab-hero-phone" data-phone data-reveal data-depth="8">
              <img src="/about/home.webp" width={780} height={1688} fetchPriority="high" alt="Monee 首頁：今天花了 420 元，還能花 1,108 元，十月結餘 36,094 元" />
            </div>
            <p className="ab-said ab-sticker" data-slap data-depth="22">
              <Mic className="ab-icon" aria-hidden />
              <span>午餐拉麵 260 刷國泰</span>
            </p>
            <p className="ab-done ab-sticker" data-slap data-depth="30">
              <span className="ab-chip ab-chip-teal"><Utensils className="ab-icon" aria-hidden /></span>
              <span className="ab-done-text">餐飲・拉麵<small>國泰信用卡</small></span>
              <span className="ab-num">−$260</span>
            </p>
            <img className="ab-badge ab-badge-a" data-slap data-depth="40" src="/about/coin-kid.png" width={512} height={512} alt="" aria-hidden />
            <img className="ab-badge ab-badge-b" data-slap data-depth="26" src="/about/receipt.png" width={512} height={512} alt="" aria-hidden />
            <img className="ab-badge ab-badge-c" data-slap data-depth="34" src="/about/piggy.png" width={512} height={512} alt="" aria-hidden />
          </div>
        </section>

        {/* 標語帶 */}
        <div className="ab-band" aria-hidden>
          <BandLine text="Know your money" mascots={['coin-kid', 'wallet-bro']} direction={-1} />
          <BandLine text="Grow your money" mascots={['piggy', 'card']} direction={1} alt />
        </div>

        {/* 三種記法 */}
        <section className="ab-entry" id="entry">
          <div className="ab-entry-head">
            <h2 className="ab-title" data-split>三種記法，挑順手的</h2>
            <p className="ab-lead" data-reveal>AI 只幫你整理成草稿，你看過、按下確認才會記進去。</p>
          </div>
          <div className="ab-entry-grid">
            <ul className="ab-ways">
              <li className="ab-way ab-sticker" data-reveal>
                <span className="ab-chip ab-chip-yellow"><Mic className="ab-icon" aria-hidden /></span>
                <div>
                  <h3>說一句</h3>
                  <p>「午餐拉麵 260 刷國泰」。金額、分類、付款帳戶一次填好。</p>
                </div>
              </li>
              <li className="ab-way ab-sticker" data-reveal>
                <span className="ab-chip ab-chip-pink"><Camera className="ab-icon" aria-hidden /></span>
                <div>
                  <h3>拍收據</h3>
                  <p>拍一張就整理成草稿。照片會留著，之後點那筆就看得到。</p>
                </div>
              </li>
              <li className="ab-way ab-sticker" data-reveal>
                <span className="ab-chip ab-chip-green"><Calculator className="ab-icon" aria-hidden /></span>
                <div>
                  <h3>自己按</h3>
                  <p>金額欄可以直接加減乘除，常買的東西點一下就帶入。</p>
                </div>
              </li>
            </ul>
            <div className="ab-phone ab-entry-phone" data-reveal>
              <img src="/about/entry.webp" width={780} height={1688} loading="lazy" alt="記一筆的畫面：上方有說一句和拍收據兩個按鈕，下方是金額、常用項目、分類和付款帳戶" />
            </div>
          </div>
        </section>

        {/* 橫向翻畫面 */}
        <section className="ab-day" id="day" data-day>
          <div className="ab-day-head">
            <h2 className="ab-title" data-split>打開就知道今天還能花多少</h2>
            <p className="ab-lead" data-reveal>照每月預算算出今天的額度。超支了也只會告訴你明天起每天可以花多少。</p>
          </div>
          <div className="ab-day-viewport" data-day-viewport tabIndex={0} role="region" aria-label="Monee 的五個畫面，可以左右捲動">
            <ol className="ab-day-track" data-day-track>
              {SHOTS.map((shot) => (
                <li key={shot.src} className="ab-shot">
                  <div className="ab-phone"><img src={`/about/${shot.src}.webp`} width={780} height={1688} loading="lazy" alt={shot.alt} /></div>
                  <h3>{shot.title}</h3>
                  <p>{shot.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 功能清單 */}
        <section className="ab-features" id="features">
          <h2 className="ab-title" data-split>記帳以外，這些也在裡面</h2>
          <ul className="ab-feature-list">
            {FEATURES.map(({ Icon, color, title, text }) => (
              <li key={title} data-reveal>
                <span className={`ab-chip ab-chip-${color}`}><Icon className="ab-icon" aria-hidden /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* 記帳戰隊 */}
        <section className="ab-keepers" id="keepers">
          <div className="ab-keepers-head">
            <h2 className="ab-title" data-split>記帳戰隊，專門抓亂花錢蟲</h2>
            <p className="ab-lead" data-reveal>白色頭盔加紅色 M 是戰隊制服。App 裡目前能選來陪你的是硬幣小子、錢包兄弟和豬撲滿。</p>
          </div>
          <ul className="ab-roster">
            {KEEPERS.map(([src, name, role]) => (
              <li key={src} data-slap>
                <img src={`/about/${src}.png`} width={512} height={512} loading="lazy" alt={name} />
                <h3>{name}</h3>
                <p>{role}</p>
              </li>
            ))}
          </ul>
          <div className="ab-bug-lane">
            <figure className="ab-bug" data-bug>
              <img src="/about/bug.png" width={512} height={512} loading="lazy" alt="亂花錢蟲" />
              <figcaption>亂花錢蟲：偷偷吃掉錢的那個</figcaption>
            </figure>
          </div>
        </section>

        {/* 資料 */}
        <section className="ab-data" id="data">
          <div className="ab-data-panel ab-sticker" data-reveal>
            <h2 className="ab-title" data-split>帳是你的，隨時帶得走</h2>
            <ul className="ab-data-list">
              {DATA.map(({ Icon, title, text }) => (
                <li key={title}>
                  <Icon className="ab-icon" aria-hidden />
                  <span><b>{title}</b>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 結尾 */}
        <section className="ab-closing">
          <div className="ab-closing-panel" data-reveal>
            <img className="ab-closing-mascot" src="/about/wallet-bro.png" width={512} height={512} loading="lazy" alt="" aria-hidden />
            <h2 className="ab-closing-title" data-split>今天花了多少？打開看看</h2>
            <p>用手機瀏覽器打開，再加到主畫面，之後就像 App 一樣點開就用。</p>
            <Link className="ab-btn" href="/">打開 Monee</Link>
          </div>
        </section>
      </main>

      <footer className="ab-footer">
        <a className="ab-logo" href="#top" aria-label="Monee 回到最上面"><BubbleLogo className="text-[30px]" /></a>
        <p className="ab-footer-tag">Know your money. Grow your money.</p>
        <nav aria-label="頁尾連結">
          <Link href="/">打開 Monee</Link>
          <Link href="/privacy">隱私權政策</Link>
        </nav>
      </footer>

      <AboutMotion />
    </div>
  );
}
