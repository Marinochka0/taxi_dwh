"""Генератор синтетического датасета поездок такси по схеме NYC TLC Yellow Taxi.

Схема колонок совпадает с реальными файлами yellow_tripdata_YYYY-MM.parquet
(упрощённый набор), поэтому etl/load_dwh.py принимает и реальные данные.

Запуск:
    python data/generate_data.py --rows 2000000 --out data/raw/trips
"""
import argparse
import os

import numpy as np
import pandas as pd

# (LocationID, зона, район, вес спроса, признак аэропорта)
ZONES = [
    (1, "Midtown Center", "Manhattan", 9.0, 0),
    (2, "Times Sq/Theatre District", "Manhattan", 8.0, 0),
    (3, "Upper East Side South", "Manhattan", 7.5, 0),
    (4, "Upper East Side North", "Manhattan", 6.5, 0),
    (5, "Upper West Side South", "Manhattan", 5.5, 0),
    (6, "Murray Hill", "Manhattan", 5.5, 0),
    (7, "Penn Station/Madison Sq West", "Manhattan", 5.5, 0),
    (8, "Midtown East", "Manhattan", 5.0, 0),
    (9, "Clinton East", "Manhattan", 4.5, 0),
    (10, "East Village", "Manhattan", 4.5, 0),
    (11, "West Village", "Manhattan", 4.0, 0),
    (12, "Greenwich Village South", "Manhattan", 3.5, 0),
    (13, "Lincoln Square East", "Manhattan", 3.5, 0),
    (14, "Financial District North", "Manhattan", 3.0, 0),
    (15, "Chelsea", "Manhattan", 4.0, 0),
    (16, "Harlem", "Manhattan", 2.5, 0),
    (17, "JFK Airport", "Queens", 6.0, 1),
    (18, "LaGuardia Airport", "Queens", 5.0, 1),
    (19, "Long Island City/Hunters Point", "Queens", 2.0, 0),
    (20, "Astoria", "Queens", 1.8, 0),
    (21, "Jackson Heights", "Queens", 1.2, 0),
    (22, "Flushing", "Queens", 0.8, 0),
    (23, "Williamsburg (North Side)", "Brooklyn", 2.2, 0),
    (24, "Downtown Brooklyn/MetroTech", "Brooklyn", 1.8, 0),
    (25, "Park Slope", "Brooklyn", 1.5, 0),
    (26, "Greenpoint", "Brooklyn", 1.4, 0),
    (27, "Bushwick South", "Brooklyn", 0.8, 0),
    (28, "Crown Heights North", "Brooklyn", 0.7, 0),
    (29, "Mott Haven/Port Morris", "Bronx", 0.6, 0),
    (30, "Fordham South", "Bronx", 0.4, 0),
    (31, "St. George/New Brighton", "Staten Island", 0.2, 0),
    (32, "Newark Airport", "EWR", 1.2, 1),
]

PAY = np.array([1, 2, 3, 4])           # 1 карта, 2 наличные, 3 без оплаты, 4 спор
PAY_P = np.array([0.74, 0.23, 0.02, 0.01])

# Профиль спроса по часам (будни / выходные) — утренний и вечерний пики
H_WD = np.array([1.6, 1.0, 0.7, 0.5, 0.6, 1.2, 2.6, 4.6, 5.8, 4.8, 4.2, 4.4,
                 4.7, 4.6, 4.8, 5.2, 5.6, 6.6, 7.4, 6.8, 5.6, 5.0, 4.2, 2.8])
H_WE = np.array([3.4, 2.6, 2.0, 1.4, 0.9, 0.8, 1.0, 1.6, 2.4, 3.2, 4.0, 4.6,
                 5.0, 5.2, 5.2, 5.2, 5.4, 5.6, 5.8, 5.6, 5.2, 4.8, 4.6, 4.0])
DOW_W = np.array([1.00, 1.03, 1.06, 1.10, 1.16, 1.12, 0.98])  # пн..вс
MON_W = np.array([0.90, 0.88, 1.02, 1.05, 1.08, 1.06, 0.98, 0.96, 1.04, 1.10, 1.08, 1.05])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rows", type=int, default=2_000_000)
    ap.add_argument("--year", type=int, default=2024)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--out", default="data/raw/trips")
    a = ap.parse_args()
    rng = np.random.default_rng(a.seed)
    os.makedirs(a.out, exist_ok=True)

    # --- справочник зон
    zdf = pd.DataFrame(ZONES, columns=["LocationID", "Zone", "Borough", "w", "is_airport"])
    zdf[["LocationID", "Zone", "Borough"]].to_csv(
        os.path.join(os.path.dirname(a.out.rstrip("/")), "taxi_zone_lookup.csv"), index=False)

    # --- время: сначала веса по часам всего года
    days = pd.date_range(f"{a.year}-01-01", f"{a.year}-12-31", freq="D")
    dw = np.array([MON_W[d.month - 1] * DOW_W[d.dayofweek] for d in days])
    hw = np.array([H_WE if d.dayofweek >= 5 else H_WD for d in days])  # (365, 24)
    w = (dw[:, None] * hw).ravel()
    w /= w.sum()
    slot = rng.choice(len(w), size=a.rows, p=w)
    day_idx, hour = slot // 24, slot % 24
    pickup = (pd.to_datetime(days[day_idx]).values.astype("datetime64[s]")
              + hour.astype("timedelta64[h]").astype("timedelta64[s]")
              + rng.integers(0, 3600, a.rows).astype("timedelta64[s]"))

    # --- зоны (ночью чуть выше доля Brooklyn/Village, днём — Midtown; упрощённо — общие веса)
    pz = zdf["w"].values / zdf["w"].sum()
    pu = rng.choice(zdf["LocationID"].values, size=a.rows, p=pz)
    do = rng.choice(zdf["LocationID"].values, size=a.rows, p=pz)
    airport = zdf.set_index("LocationID")["is_airport"]
    pu_air = airport.loc[pu].values.astype(bool)
    do_air = airport.loc[do].values.astype(bool)
    air = pu_air | do_air

    # --- расстояние и длительность
    dist = rng.lognormal(mean=0.55, sigma=0.7, size=a.rows)
    dist = np.where(air, rng.lognormal(2.45, 0.35, a.rows), dist)
    dist = np.clip(dist, 0.1, 60).round(2)
    speed = np.where(np.isin(hour, [8, 9, 17, 18, 19]), 9.5, 13.5) * rng.uniform(0.7, 1.4, a.rows)
    speed = np.where(air, 24 * rng.uniform(0.7, 1.2, a.rows), speed)
    dur_s = (dist / speed * 3600 + rng.uniform(120, 300, a.rows)).astype(int)
    dropoff = pickup + dur_s.astype("timedelta64[s]")

    # --- оплата и деньги
    pay = rng.choice(PAY, size=a.rows, p=PAY_P)
    fare = 3.0 + 2.9 * dist + 0.5 * dur_s / 60 * 0.35
    fare = np.where(air & (pu == 17), 70.0 + 0.0 * fare, fare)          # JFK фикс
    fare = (fare * rng.uniform(0.95, 1.08, a.rows)).round(2)
    night = (hour >= 20) | (hour < 6)
    peak = (~night) & np.isin(hour, [16, 17, 18, 19]) & (pd.DatetimeIndex(pickup).dayofweek < 5)
    extra = np.where(night, 1.0, np.where(peak, 2.5, 0.0))
    mta = np.full(a.rows, 0.5)
    tip = np.where(pay == 1, fare * rng.choice([0, .1, .15, .18, .2, .25], a.rows,
                                               p=[.12, .08, .2, .2, .3, .1]), 0.0).round(2)
    tolls = np.where(air | (rng.random(a.rows) < 0.04), 6.55, 0.0)
    total = (fare + extra + mta + tip + tolls + 1.0).round(2)
    total = np.where(pay == 3, 0.0, total)

    df = pd.DataFrame({
        "VendorID": rng.choice([1, 2], a.rows, p=[0.35, 0.65]).astype("int8"),
        "tpep_pickup_datetime": pickup,
        "tpep_dropoff_datetime": dropoff,
        "passenger_count": rng.choice([1, 2, 3, 4, 5, 6], a.rows,
                                      p=[.71, .15, .04, .03, .05, .02]).astype("int8"),
        "trip_distance": dist,
        "PULocationID": pu.astype("int16"),
        "DOLocationID": do.astype("int16"),
        "payment_type": pay.astype("int8"),
        "fare_amount": fare,
        "extra": extra,
        "mta_tax": mta,
        "tip_amount": tip,
        "tolls_amount": tolls,
        "total_amount": total,
    })

    # --- «грязные» записи (≈0.6 %) для демонстрации очистки
    bad = rng.random(a.rows)
    df.loc[bad < 0.002, "trip_distance"] = 0.0
    df.loc[(bad >= 0.002) & (bad < 0.004), "fare_amount"] = -abs(df["fare_amount"])
    m = (bad >= 0.004) & (bad < 0.006)
    df.loc[m, "tpep_dropoff_datetime"] = df.loc[m, "tpep_pickup_datetime"] - pd.Timedelta(minutes=5)

    # --- запись помесячно (как в оригинальном TLC)
    df["_m"] = pd.DatetimeIndex(df["tpep_pickup_datetime"]).month
    for mth, part in df.groupby("_m"):
        part.drop(columns="_m").to_parquet(
            os.path.join(a.out, f"yellow_tripdata_{a.year}-{mth:02d}.parquet"), index=False)
    print(f"готово: {len(df):,} строк -> {a.out}")


if __name__ == "__main__":
    main()
