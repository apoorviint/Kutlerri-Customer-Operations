"use client";

import { useState } from "react";
import { addDays, fShort, n0 } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { Async } from "@/components/ui";

type Periods = { weeks: { monday: string; through: string; final: boolean }[]; months: { month: string }[]; through: string };
type Person = { id: number; name: string; dials: number; meaningful: number; mql: number; orders: number; dialPoints: number; meaningfulPoints: number; mqlPoints: number; orderPoints: number; points: number };
type Board = { kind: string; start: string; from: string; through: string | null; final: boolean; rows: { rank: number; points: number; names: string; people: Person[] }[] };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;

/** The Representatives' scorecard: points by week (building up day by day) and by month. */
export default function ScorecardView() {
  const periods = useApi<Periods>("/scorecard/periods");
  const [kind, setKind] = useState<"week" | "month">("week");
  const [pick, setPick] = useState<{ week?: string; month?: string }>({});
  const p = periods.data;
  const start = kind === "week" ? pick.week ?? p?.weeks[0]?.monday : pick.month ?? p?.months[0]?.month;
  const board = useApi<Board>(start ? `/scorecard?kind=${kind}&start=${start}` : null);

  return (
    <>
      <div className="choices compact sc-kind" role="group" aria-label="Weekly or monthly">
        <button className="big" aria-pressed={kind === "week"} onClick={() => setKind("week")}>Weekly</button>
        <button className="big" aria-pressed={kind === "month"} onClick={() => setKind("month")}>Monthly</button>
      </div>

      <Async state={periods}>
        {(pd) => {
          const list = kind === "week" ? pd.weeks : pd.months;
          return list.length === 0 ? (
            <div className="empty">{kind === "week" ? "No week has been counted yet. Monday's points show on Tuesday." : "No month is complete yet. A month shows once its last day is counted."}</div>
          ) : (
            <section className="panel sc-panel">
              <header className="rv-head">
                <h3>{kind === "week" ? "Week" : "Month"}</h3>
                <select aria-label={kind === "week" ? "Choose a week" : "Choose a month"} value={start ?? ""}
                  onChange={(e) => setPick({ ...pick, [kind]: e.target.value })}>
                  {kind === "week"
                    ? pd.weeks.map((w) => <option key={w.monday} value={w.monday}>{fShort(w.monday)} – {fShort(addDays(w.monday, 6))}{w.final ? "" : ` (so far, through ${fShort(w.through)})`}</option>)
                    : pd.months.map((m) => <option key={m.month} value={m.month}>{monthName(m.month)}</option>)}
                </select>
              </header>
              <Async state={board}>
                {(b) => (
                  <>
                    <p className="small sc-note">
                      {b.through ? <>Counted through <b>{fShort(b.through)}</b>{b.final ? " · final" : " · still building up"}</> : "Nothing is counted yet."}
                    </p>
                    {b.rows.length === 0 ? <div className="empty">No points in this period.</div> : (
                      <div className="tablewrap">
                        <table>
                          <thead>
                            <tr>
                              <th className="left">Rank</th><th className="left">Representative</th><th>Points</th>
                              <th>Dials<small>points</small></th><th>Meaningful<small>points</small></th><th>MQLs<small>points</small></th><th>Orders closed<small>points</small></th>
                            </tr>
                          </thead>
                          <tbody>
                            {b.rows.map((r) => (
                              <tr key={r.rank} className={r.rank <= 3 ? `sc-top sc-r${r.rank}` : undefined}>
                                <td className="name sc-rank">{r.rank}</td>
                                <td className="name txt">{r.names}</td>
                                <td className="sc-pts">{n0(r.points)}</td>
                                <td>{r.people.map((x) => <div key={x.id}>{n0(x.dials)}<small>{n0(x.dialPoints)}</small></div>)}</td>
                                <td>{r.people.map((x) => <div key={x.id}>{n0(x.meaningful)}<small>{n0(x.meaningfulPoints)}</small></div>)}</td>
                                <td>{r.people.map((x) => <div key={x.id}>{n0(x.mql)}<small>{n0(x.mqlPoints)}</small></div>)}</td>
                                <td>{r.people.map((x) => <div key={x.id}>{n0(x.orders)}<small>{n0(x.orderPoints)}</small></div>)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <p className="pnote">
                      How points are earned: 1 point for every 10 dials (at most 20 a day, at 200 dials) · 4 for each meaningful conversation (90+ seconds) · 8 for each MQL · for each order closed (paid that day): 300 net new, 200 repeat, 100 email (orders paid before 30 Nov 2026 are all 300).
                      A week is Monday to Sunday, so payments made on the weekend count too; a day is counted from the next morning, and the week is final on Monday. When people tie, their names share one line.
                    </p>
                  </>
                )}
              </Async>
            </section>
          );
        }}
      </Async>
    </>
  );
}
