import Link from "next/link";
import {
  formatCompact,
  formatNumber,
  formatPercent,
  niceTicks,
  type RankedItem,
} from "@/lib/analytics/compute";

// Server-rendered charts (plain SVG and HTML, no client JavaScript).
// Hover shows the exact value through <title>; every chart has a table view.

interface TableLabels {
  table: string;
  name: string;
  amount: string;
  share: string;
  noData: string;
}

export function YearBars({
  years,
  selected,
  locale,
  hrefFor,
  labels,
}: {
  years: { year: number; amount: number }[];
  selected: number;
  locale: string;
  hrefFor: (year: number) => string;
  labels: TableLabels & { year: string };
}) {
  const width = 640;
  const height = 220;
  const pad = { top: 12, right: 8, bottom: 28, left: 56 };
  const max = Math.max(...years.map((y) => y.amount), 0);
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const slot = plotW / Math.max(years.length, 1);
  const barW = Math.min(36, slot * 0.6);
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={labels.year}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
            <text className="axis" x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
              {formatCompact(t, locale)}
            </text>
          </g>
        ))}
        {years.map((d, i) => {
          const x = pad.left + i * slot + (slot - barW) / 2;
          const h = Math.max(0, y(0) - y(d.amount));
          return (
            <Link key={d.year} href={hrefFor(d.year)} scroll={false}>
              <rect
                className="hit"
                x={pad.left + i * slot}
                y={pad.top}
                width={slot}
                height={plotH}
              />
              <rect
                className={d.year === selected ? "bar bar-selected" : "bar"}
                x={x}
                y={y(0) - h}
                width={barW}
                height={h}
                rx={Math.min(4, barW / 2)}
              />
              <title>{`${d.year}: ${formatNumber(d.amount, locale)}`}</title>
              <text
                className={d.year === selected ? "axis axis-strong" : "axis"}
                x={x + barW / 2}
                y={height - 8}
                textAnchor="middle"
              >
                {d.year}
              </text>
            </Link>
          );
        })}
      </svg>
      <details>
        <summary>{labels.table}</summary>
        <table>
          <thead>
            <tr>
              <th>{labels.year}</th>
              <th className="num">{labels.amount}</th>
            </tr>
          </thead>
          <tbody>
            {years.map((d) => (
              <tr key={d.year}>
                <td>{d.year}</td>
                <td className="num">{formatNumber(d.amount, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export function MonthLines({
  current,
  previous,
  currentLabel,
  previousLabel,
  months,
  locale,
  labels,
}: {
  current: number[];
  previous: number[] | null;
  currentLabel: string;
  previousLabel: string;
  months: string[];
  locale: string;
  labels: TableLabels & { month: string };
}) {
  const width = 640;
  const height = 240;
  const pad = { top: 16, right: 16, bottom: 28, left: 56 };
  const max = Math.max(...current, ...(previous ?? []), 0);
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const x = (i: number) => pad.left + (i / 11) * plotW;
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  const path = (values: number[]) =>
    values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(v)}`).join(" ");

  return (
    <figure className="chart">
      <ul className="legend">
        <li>
          <span className="swatch swatch-current" />
          {currentLabel}
        </li>
        {previous && (
          <li>
            <span className="swatch swatch-previous" />
            {previousLabel}
          </li>
        )}
      </ul>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={currentLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
            <text className="axis" x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
              {formatCompact(t, locale)}
            </text>
          </g>
        ))}
        {months.map((m, i) => (
          <text key={m} className="axis" x={x(i)} y={height - 8} textAnchor="middle">
            {m}
          </text>
        ))}
        {previous && <path className="line line-previous" d={path(previous)} />}
        <path className="line line-current" d={path(current)} />
        {current.map((v, i) => (
          <g key={months[i]}>
            <rect
              className="hit"
              x={x(i) - plotW / 22}
              y={pad.top}
              width={plotW / 11}
              height={plotH}
            />
            <circle className="dot" cx={x(i)} cy={y(v)} r={4} />
            <title>
              {`${months[i]}: ${formatNumber(v, locale)}` +
                (previous ? ` · ${previousLabel}: ${formatNumber(previous[i] ?? 0, locale)}` : "")}
            </title>
          </g>
        ))}
      </svg>
      <details>
        <summary>{labels.table}</summary>
        <table>
          <thead>
            <tr>
              <th>{labels.month}</th>
              <th className="num">{currentLabel}</th>
              {previous && <th className="num">{previousLabel}</th>}
            </tr>
          </thead>
          <tbody>
            {months.map((m, i) => (
              <tr key={m}>
                <td>{m}</td>
                <td className="num">{formatNumber(current[i] ?? 0, locale)}</td>
                {previous && <td className="num">{formatNumber(previous[i] ?? 0, locale)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export function RankList({
  items,
  locale,
  labels,
}: {
  items: RankedItem[];
  locale: string;
  labels: TableLabels;
}) {
  if (items.length === 0) return <p className="muted">{labels.noData}</p>;
  const max = Math.max(...items.map((i) => i.value));
  return (
    <figure className="chart">
      <ol className="rank">
        {items.map((item) => (
          <li key={item.name} title={`${item.name}: ${formatNumber(item.value, locale)}`}>
            <span className="rank-name">{item.name}</span>
            <span className="rank-track">
              <span
                className={item.other ? "rank-bar rank-bar-other" : "rank-bar"}
                style={{ width: `${max > 0 ? Math.max(0.5, (item.value / max) * 100) : 0}%` }}
              />
            </span>
            <span className="rank-value">{formatCompact(item.value, locale)}</span>
            <span className="rank-share">{formatPercent(item.share, locale)}</span>
          </li>
        ))}
      </ol>
      <details>
        <summary>{labels.table}</summary>
        <table>
          <thead>
            <tr>
              <th>{labels.name}</th>
              <th className="num">{labels.amount}</th>
              <th className="num">{labels.share}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.name}>
                <td>{item.name}</td>
                <td className="num">{formatNumber(item.value, locale)}</td>
                <td className="num">{formatPercent(item.share, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
