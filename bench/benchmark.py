"""Сравнение времени выполнения аналитических запросов:
RAW (сырая таблица + join со справочником) vs STAR (факт + измерения) vs MART (витрина).

    python bench/benchmark.py --warehouse warehouse --out bench/results_2m.json

Запускать из той же папки, где выполнялся load_dwh.py (там лежит metastore_db).
Для каждого запроса: 1 прогрев + N замеров, берётся медиана. Результаты трёх
вариантов сверяются между собой (контроль корректности витрины).
"""
import argparse
import json
import os
import statistics
import time

from pyspark.sql import SparkSession

CLEAN = ("t.trip_distance > 0 AND t.fare_amount > 0 "
         "AND t.tpep_dropoff_datetime > t.tpep_pickup_datetime")

QUERIES = {
    "Q1_revenue_by_hour_borough": {
        "raw": f"""
            SELECT hour(t.tpep_pickup_datetime) AS hour, z.Borough AS borough,
                   COUNT(*) AS trips, ROUND(SUM(t.total_amount),2) AS revenue,
                   ROUND(SUM(t.total_amount)/COUNT(*),2) AS avg_check
            FROM raw_trips t JOIN raw_zones z ON t.PULocationID = z.LocationID
            WHERE {CLEAN}
            GROUP BY hour(t.tpep_pickup_datetime), z.Borough""",
        "star": """
            SELECT f.hour_key AS hour, z.borough AS borough,
                   COUNT(*) AS trips, ROUND(SUM(f.total_amount),2) AS revenue,
                   ROUND(SUM(f.total_amount)/COUNT(*),2) AS avg_check
            FROM fact_trip f JOIN dim_zone z ON f.pu_zone_key = z.zone_key
            GROUP BY f.hour_key, z.borough""",
        "mart": """
            SELECT hour, pu_borough AS borough, SUM(trips) AS trips,
                   ROUND(SUM(revenue),2) AS revenue,
                   ROUND(SUM(revenue)/SUM(trips),2) AS avg_check
            FROM mart_revenue_hour_zone GROUP BY hour, pu_borough""",
    },
    "Q2_top10_zones_by_revenue": {
        "raw": f"""
            SELECT z.Zone AS zone, ROUND(SUM(t.total_amount),2) AS revenue
            FROM raw_trips t JOIN raw_zones z ON t.PULocationID = z.LocationID
            WHERE {CLEAN} GROUP BY z.Zone ORDER BY revenue DESC LIMIT 10""",
        "star": """
            SELECT z.zone AS zone, ROUND(SUM(f.total_amount),2) AS revenue
            FROM fact_trip f JOIN dim_zone z ON f.pu_zone_key = z.zone_key
            GROUP BY z.zone ORDER BY revenue DESC LIMIT 10""",
        "mart": """
            SELECT pu_zone AS zone, ROUND(SUM(revenue),2) AS revenue
            FROM mart_revenue_hour_zone GROUP BY pu_zone ORDER BY revenue DESC LIMIT 10""",
    },
    "Q3_daily_trend": {
        "raw": f"""
            SELECT to_date(t.tpep_pickup_datetime) AS day, COUNT(*) AS trips,
                   ROUND(SUM(t.total_amount),2) AS revenue
            FROM raw_trips t WHERE {CLEAN} GROUP BY to_date(t.tpep_pickup_datetime)""",
        "star": """
            SELECT d.full_date AS day, COUNT(*) AS trips,
                   ROUND(SUM(f.total_amount),2) AS revenue
            FROM fact_trip f JOIN dim_date d ON f.date_key = d.date_key GROUP BY d.full_date""",
        "mart": """
            SELECT full_date AS day, trips, revenue FROM mart_daily""",
    },
}


def timed(spark, sql):
    t0 = time.perf_counter()
    rows = spark.sql(sql).collect()
    return time.perf_counter() - t0, rows


def norm(rows):
    return sorted(tuple(round(v, 1) if isinstance(v, float) else str(v) for v in r) for r in rows)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--warehouse", default="warehouse")
    ap.add_argument("--runs", type=int, default=5)
    ap.add_argument("--cores", default="2")
    ap.add_argument("--out", default="bench/results.json")
    a = ap.parse_args()

    spark = (SparkSession.builder.appName("taxi_dwh_bench").master(f"local[{a.cores}]")
             .config("spark.sql.warehouse.dir", os.path.abspath(a.warehouse))
             .config("spark.driver.memory", "5g")
             .config("spark.sql.shuffle.partitions", "8")
             .config("spark.sql.session.timeZone", "UTC")
             .config("spark.ui.enabled", "false")
             .enableHiveSupport().getOrCreate())
    spark.sparkContext.setLogLevel("ERROR")
    spark.sql("USE taxi_dwh")

    raw_rows = spark.table("raw_trips").count()
    out = {"raw_rows": raw_rows, "fact_rows": spark.table("fact_trip").count(),
           "mart_rows": spark.table("mart_revenue_hour_zone").count(), "queries": {}}
    for qname, variants in QUERIES.items():
        res, results = {}, {}
        for v, sql in variants.items():
            timed(spark, sql)                                 # прогрев
            ts = []
            for _ in range(a.runs):
                t, rows = timed(spark, sql)
                ts.append(t)
            res[v] = {"median_s": round(statistics.median(ts), 3),
                      "min_s": round(min(ts), 3), "max_s": round(max(ts), 3)}
            results[v] = norm(rows)
        res["results_match"] = (results["raw"] == results["star"] == results["mart"])
        res["speedup_mart_vs_raw"] = round(res["raw"]["median_s"] / res["mart"]["median_s"], 1)
        res["speedup_mart_vs_star"] = round(res["star"]["median_s"] / res["mart"]["median_s"], 1)
        out["queries"][qname] = res
        print(qname, json.dumps(res, ensure_ascii=False))
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    json.dump(out, open(a.out, "w"), ensure_ascii=False, indent=2)
    spark.stop()


if __name__ == "__main__":
    main()
