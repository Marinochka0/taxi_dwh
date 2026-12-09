"""Графики для отчёта: строятся из CSV, выгруженных из витрин."""
import json
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as mp
import pandas as pd

D = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(os.path.dirname(D), "bench")
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10,
                     "axes.spines.top": False, "axes.spines.right": False,
                     "axes.grid": True, "grid.alpha": .25})
C1, C2, C3, GR = "#2a6fdb", "#e8833a", "#2f9e6e", "#9aa3ad"


def save(fig, name):
    fig.tight_layout()
    fig.savefig(os.path.join(D, name), dpi=170)
    plt.close(fig)


daily = pd.read_csv(os.path.join(D, "daily.csv"), parse_dates=["full_date"])
hw = pd.read_csv(os.path.join(D, "hour_weekend.csv"))
zones = pd.read_csv(os.path.join(D, "zones.csv"))
hb = pd.read_csv(os.path.join(D, "hour_borough.csv"))


def ch_daily(ax):
    d = daily.sort_values("full_date")
    ax.plot(d.full_date, d.trips, color=GR, lw=.8, label="по дням")
    ax.plot(d.full_date, d.trips.rolling(7, center=True).mean(), color=C1, lw=2, label="скользящее среднее, 7 дн.")
    ax.set_title("Динамика спроса: поездок в день"); ax.set_ylabel("поездок"); ax.legend(frameon=False)


def ch_hour(ax):
    # среднее число поездок за час на один день типа (будни/выходные)
    nd = daily.groupby("is_weekend").size().to_dict()
    for we, col, lab in ((False, C1, "будни"), (True, C2, "выходные")):
        s = hw[hw.is_weekend == we].sort_values("hour")
        ax.plot(s.hour, s.trips / nd[we], color=col, lw=2, marker="o", ms=3, label=lab)
    ax.set_xticks(range(0, 24, 2)); ax.set_xlabel("час посадки"); ax.set_ylabel("поездок в час (в среднем за день)")
    ax.set_title("Профиль спроса по часам"); ax.legend(frameon=False)


def ch_zones(ax):
    t = zones.head(10).iloc[::-1]
    cols = [C2 if "Airport" in z else C1 for z in t.zone]
    ax.barh(t.zone, t.revenue / 1e6, color=cols); ax.grid(axis="y", alpha=0)
    ax.set_xlabel("выручка за год, млн $"); ax.set_title("Топ-10 зон посадки по выручке")
    ax.legend(handles=[mp.Patch(color=C2, label="аэропорты"), mp.Patch(color=C1, label="остальные")],
              frameon=False, loc="lower right")


def ch_borough(ax):
    b = hb.groupby("borough").revenue.sum().sort_values()
    ax.barh(b.index, b / 1e6, color=C3); ax.grid(axis="y", alpha=0)
    for i, v in enumerate(b / 1e6):
        ax.text(v, i, f" {v:.1f}", va="center", fontsize=9)
    ax.set_xlabel("выручка за год, млн $"); ax.set_title("Выручка по районам")


for fn, name, size in ((ch_daily, "chart_daily.png", (7.5, 3.6)), (ch_hour, "chart_hours.png", (7.5, 3.6)),
                       (ch_zones, "chart_zones.png", (7.5, 4.2)), (ch_borough, "chart_borough.png", (7.5, 3.4))):
    f, a = plt.subplots(figsize=size); fn(a); save(f, name)

# макет дашборда 2x2 (аналог Superset)
f, ax = plt.subplots(2, 2, figsize=(13, 7.6))
ch_daily(ax[0, 0]); ch_hour(ax[0, 1]); ch_zones(ax[1, 0]); ch_borough(ax[1, 1])
f.suptitle("Макет дашборда «Такси: спрос и выручка» (matplotlib; в Superset те же 4 чарта)", fontsize=12, y=.995)
save(f, "dashboard_mockup.png")

# бенчмарк
res = {n: json.load(open(os.path.join(B, f"results_{n}.json"))) for n in ("2m", "10m")}
f, axs = plt.subplots(1, 2, figsize=(10, 3.8), sharey=False)
lab = {"Q1_revenue_by_hour_borough": "Q1\nчасы×районы", "Q2_top10_zones_by_revenue": "Q2\nтоп-10 зон",
       "Q3_daily_trend": "Q3\nпо дням"}
for ax, (n, r) in zip(axs, res.items()):
    qs = list(r["queries"]); x = range(len(qs)); w = .26
    for i, (v, col, vl) in enumerate((("raw", GR, "сырая таблица"), ("star", C1, "звезда"), ("mart", C3, "витрина"))):
        vals = [r["queries"][q][v]["median_s"] for q in qs]
        bars = ax.bar([k + (i - 1) * w for k in x], vals, w, color=col, label=vl)
        for bb, vv in zip(bars, vals):
            ax.text(bb.get_x() + bb.get_width() / 2, vv, f"{vv:.2f}", ha="center", va="bottom", fontsize=8)
    ax.set_xticks(list(x)); ax.set_xticklabels([lab[q] for q in qs]); ax.set_ylabel("время, с (медиана из 5)")
    ax.set_title(f"{r['raw_rows'] / 1e6:.0f} млн строк"); ax.grid(axis="x", alpha=0)
axs[0].legend(frameon=False)
save(f, "chart_bench.png")

# схема звезды
f, ax = plt.subplots(figsize=(9.5, 5.6)); ax.set_xlim(0, 10); ax.set_ylim(0, 6.3); ax.axis("off")


def box(x, y, w, h, title, rows, fc, tc="white"):
    ax.add_patch(mp.FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=.08", fc="white", ec=fc, lw=2))
    ax.add_patch(mp.Rectangle((x, y + h - .45), w, .45, fc=fc, ec=fc))
    ax.text(x + w / 2, y + h - .23, title, ha="center", va="center", color=tc, fontsize=10, weight="bold")
    for i, r in enumerate(rows):
        ax.text(x + .12, y + h - .72 - i * .3, r, fontsize=8.2, va="center", family="DejaVu Sans Mono")


box(3.45, 0.9, 3.1, 5.1, "fact_trip",
    ["trip_id (PK)", "date_key (FK)", "hour_key (FK)", "pu_zone_key (FK)", "do_zone_key (FK)", "payment_key (FK)",
     "vendor_id", "passenger_count", "pickup_ts / dropoff_ts", "trip_distance", "trip_duration_min", "fare_amount",
     "tip_amount / tolls_amount", "total_amount"], C1)
box(0.1, 3.8, 2.7, 2.2, "dim_date", ["date_key (PK)", "full_date", "year, month, day", "day_of_week", "is_weekend"], C3)
box(0.1, 1.6, 2.7, 1.5, "dim_hour", ["hour_key (PK)", "part_of_day"], C3)
box(7.2, 4.2, 2.7, 1.8, "dim_zone  (роль: PU и DO)", ["zone_key (PK)", "zone", "borough"], C3)
box(7.2, 1.6, 2.7, 1.5, "dim_payment", ["payment_key (PK)", "payment_name"], C3)
for (x0, y0, x1, y1) in ((2.8, 4.9, 3.45, 5.2), (2.8, 2.4, 3.45, 3.6), (6.55, 5.2, 7.2, 5.0), (6.55, 3.0, 7.2, 2.4)):
    ax.annotate("", (x1, y1), (x0, y0), arrowprops=dict(arrowstyle="-", color=GR, lw=1.6))
ax.text(5, 0.3, "Схема «звезда»: один факт и четыре измерения; dim_zone подключается дважды (посадка, высадка)",
        ha="center", fontsize=9)
save(f, "schema_star.png")
print("ok")
