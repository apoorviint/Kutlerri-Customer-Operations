"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { addDays, fShort, n0 } from "@/lib/format";
import { useApi, useMe } from "@/lib/hooks";
import { Async } from "@/components/ui";
import RepPhoto from "@/components/RepPhoto";

type Periods = { weeks: { monday: string; through: string; final: boolean }[]; months: { month: string; final: boolean }[] };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
type Person = { id: number; name: string; dials: number; meaningful: number; mql: number; orders: number; points: number };
type Board = { through: string | null; final: boolean; rows: { rank: number; points: number; names: string; people: Person[] }[] };
type Entry = Person & { place: number };

const MQL_POINTS = 8;

function weekNumber(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y0 = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - y0) / 86400000 + 1) / 7);
}
const flat = (b?: Board | null): Entry[] => (b?.rows ?? []).flatMap((r) => r.people.map((p) => ({ ...p, place: r.rank })));
const initial = (n: string) => (n.trim()[0] ?? "?").toUpperCase();
const ordinal = ["", "1ST", "2ND", "3RD"];

/** The Representatives' leaderboard, made to be shown on a screen for the Customer Ops team. */
export default function Leaderboard() {
  const me = useMe();
  const router = useRouter();
  // the screen is laid out for 1920 x 1080 and scaled to fit the window, so all of it is always in view
  const [size, setSize] = useState({ w: 1920, h: 1080 });
  useEffect(() => {
    const fit = () => { setSize({ w: window.innerWidth, h: window.innerHeight }); setShrink(1); };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  const [shrink, setShrink] = useState(1); // smaller when the content is taller than the window, so nothing is cut off
  const scale = Math.min(size.w / 1920, size.h / 1080) * shrink;
  const stage = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<"week" | "month">("week");
  const [pick, setPick] = useState<{ week?: string; month?: string }>({});
  const periods = useApi<Periods>("/scorecard/periods?open=1"); // the week or month still building up is the first one
  const starts = kind === "week" ? periods.data?.weeks.map((w) => w.monday) : periods.data?.months.map((m) => m.month);
  const cur = pick[kind] ?? starts?.[0];
  const prev = starts && cur ? starts[starts.indexOf(cur) + 1] : undefined;
  const label = (st: string) => kind === "week" ? `Week ${weekNumber(st)} · ${fShort(st)} – ${fShort(addDays(st, 6))}` : monthName(st);
  const board = useApi<Board>(cur ? `/scorecard?kind=${kind}&start=${cur}` : null);
  const last = useApi<Board>(prev ? `/scorecard?kind=${kind}&start=${prev}` : null);
  useLayoutEffect(() => {
    const el = stage.current;
    if (el && el.scrollHeight > el.clientHeight + 1) setShrink((s) => s * (el.clientHeight / el.scrollHeight) * 0.99);
  }, [size, shrink, board.data, last.data, kind, cur]);

  useEffect(() => {
    document.documentElement.dataset.theme = "light";
  }, []);

  async function signOut() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  }

  return (
    <div className="lb-stage"><div className="lb" ref={stage} style={{ transform: `scale(${scale})`, width: `${size.w / scale}px`, height: `${size.h / scale}px` }}>
      <header className="lb-top">
        <div className="lb-brand">
          <img src="/leaderboard-logo.png" alt="Kutlerri.ai" width={236} height={46} />
          <div className="lb-ttl"><h1>BDR Leaderboard</h1><p>Keep the hustle going, from Dial to Delivery</p></div>
        </div>
        <div className="lb-right">
          <div className="lb-pick">
            <button aria-pressed={kind === "week"} onClick={() => setKind("week")}>Weekly</button>
            <button aria-pressed={kind === "month"} onClick={() => setKind("month")}>Monthly</button>
            {starts && cur && (
              <select aria-label={kind === "week" ? "Choose a week" : "Choose a month"} value={cur} onChange={(e) => setPick({ ...pick, [kind]: e.target.value })}>
                {starts.map((st, i) => <option key={st} value={st}>{label(st)}{i === 0 ? " (live)" : ""}</option>)}
              </select>
            )}
          </div>
          {me?.role === "LEADERBOARD"
            ? <button className="lb-live" onClick={signOut}>Sign out</button>
            : <Link href="/dashboard" className="lb-live">← Back to dashboard</Link>}
        </div>
      </header>

      <Async state={periods}>
        {() => !cur ? <div className="empty">{kind === "week" ? "No week has been counted yet. Monday's points show on Tuesday." : "No month has been counted yet."}</div> : (
          <Async state={board}>
            {(b) => {
              const everyone = flat(b);
              const all = everyone.slice(0, 7); // the screen shows the top 7
              const top = all.slice(0, 3);
              const rest = all.slice(3);
              const podium = [top[1], top[0], top[2]].filter(Boolean) as Entry[];
              const team = everyone.reduce((a, p) => ({ orders: a.orders + p.orders, mql: a.mql + p.mql, conv: a.conv + p.meaningful, dials: a.dials + p.dials }), { orders: 0, mql: 0, conv: 0, dials: 0 });
              const mvp = flat(last.data)[0];
              // orders paid before 30 Nov 2026 are all 300; from then on the order bucket decides
              const byBucket = kind === "week" ? addDays(cur, 6) >= "2026-11-30" : cur >= "2026-12"; // November 2026 shows 300
              return (
                <div className="lb-grid">
                  <div className="lb-main">
                    <div className="lb-sec"><span>Top performers</span><em>Points this {kind}{b.through ? ` · counted through ${fShort(b.through)}` : ""}</em></div>
                    {top.length === 0 ? <div className="empty">No points in this {kind} yet.</div> : (
                      <div className="lb-rail">
                        {podium.map((p) => {
                          const first = p.place === 1;
                          const lead = first && top[1] ? p.points - top[1].points : 0;
                          return (
                            <article key={p.id} className={`lb-card${first ? " first" : ""}`}>
                              <i className="lb-pin" aria-hidden />
                              <div className="lb-who">
                                <RepPhoto name={p.name} className="lb-av" />
                                <div><small>{ordinal[p.place] ?? `${p.place}TH`} PLACE</small><h2>{p.name}</h2></div>
                              </div>
                              <div className="lb-pts"><b>{n0(p.points)}</b><small>PTS</small>{lead > 0 && <span className="lb-lead">+{n0(lead)} LEAD</span>}</div>
                              <ul>
                                <li><span>Orders</span><b>{n0(p.orders)}</b></li>
                                <li><span>MQLs</span><b>{n0(p.mql)}</b></li>
                                <li><span>Conversations</span><b>{n0(p.meaningful)}</b></li>
                                <li><span>Dials</span><b>{n0(p.dials)}</b></li>
                              </ul>
                            </article>
                          );
                        })}
                      </div>
                    )}

                    {rest.length > 0 && (
                      <div className="lb-chase">
                        <div className="lb-row lb-h"><span>Chasing the podium</span><span>Orders</span><span>MQLs</span><span>Conversations</span><span>Dials</span><span>Points</span><span>To move up</span></div>
                        {rest.map((p, i) => {
                          const above = all[3 + i - 1];
                          const need = Math.floor((above.points - p.points) / MQL_POINTS) + 1;
                          return (
                            <div key={p.id} className="lb-row">
                              <span className="lb-nm"><i>{p.place}</i><span className="lb-av sm">{initial(p.name)}</span>{p.name}</span>
                              <span className="dim">{n0(p.orders)}</span><span>{n0(p.mql)}</span><span>{n0(p.meaningful)}</span><span>{n0(p.dials)}</span>
                              <b>{n0(p.points)}</b>
                              <span className="lb-up"><b>{need} MQL{need === 1 ? "" : "s"}</b> to pass {above.name}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <aside className="lb-side">
                    {mvp && prev && (
                      <div className="lb-mvp">
                        <small>LAST {kind.toUpperCase()}&apos;S MVP</small><em>{label(prev)}</em>
                        <h2>{mvp.name}</h2>
                        <div className="lb-two"><div><b>{n0(mvp.points)}</b><small>POINTS</small></div><div><b>{n0(mvp.orders)}</b><small>ORDERS</small></div></div>
                      </div>
                    )}
                    <div className="lb-team">
                      <small>TEAM THIS {kind.toUpperCase()}</small>
                      <div className="lb-four">
                        <div><b>{n0(team.orders)}</b><small>ORDERS</small></div><div><b>{n0(team.mql)}</b><small>MQLS</small></div>
                        <div><b>{n0(team.conv)}</b><small>CONVERSATIONS</small></div><div><b>{n0(team.dials)}</b><small>DIALS</small></div>
                      </div>
                    </div>
                    <div className="lb-how">
                      <small>HOW POINTS WORK</small>
                      <ul>
                        {byBucket
                          ? <><li><span>Net new order</span><b>300</b></li><li><span>Repeat order</span><b>200</b></li><li><span>Touch point order</span><b>100</b></li></>
                          : <li><span>Order closed</span><b>300</b></li>}
                        <li><span>MQL</span><b>8</b></li>
                        <li><span>Conversation (90s+)</span><b>4</b></li><li><span>Every 10 dials</span><b>1</b></li>
                      </ul>
                    </div>
                  </aside>
                </div>
              );
            }}
          </Async>
        )}
      </Async>
    </div></div>
  );
}
