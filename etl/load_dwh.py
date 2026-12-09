"""Загрузка данных и построение хранилища в Spark.

    python etl/load_dwh.py --raw data/raw/trips --zones data/raw/taxi_zone_lookup.csv \
                           --warehouse warehouse

Шаги: DDL (sql/01) -> заполнение звезды (sql/02) -> витрины (sql/03).
Подходит и для реальных файлов yellow_tripdata_YYYY-MM.parquet (оставьте в них
только перечисленные в DDL колонки либо расширьте raw_trips).
"""
import argparse
import os
import re
import time

from pyspark.sql import SparkSession

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def run_script(spark, path, subs):
    text = open(path, encoding="utf-8").read()
    for k, v in subs.items():
        text = text.replace("${" + k + "}", v)
    text = re.sub(r"--[^\n]*", "", text)           # убрать комментарии
    for stmt in [s.strip() for s in text.split(";") if s.strip()]:
        t0 = time.time()
        spark.sql(stmt)
        print(f"  [{time.time() - t0:6.1f} c] {stmt.splitlines()[0][:80]}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default=os.path.join(ROOT, "data/raw/trips"))
    ap.add_argument("--zones", default=os.path.join(ROOT, "data/raw/taxi_zone_lookup.csv"))
    ap.add_argument("--warehouse", default=os.path.join(ROOT, "warehouse"))
    ap.add_argument("--cores", default="2")
    a = ap.parse_args()

    spark = (SparkSession.builder.appName("taxi_dwh_etl")
             .master(f"local[{a.cores}]")
             .config("spark.sql.warehouse.dir", os.path.abspath(a.warehouse))
             .config("spark.driver.memory", "4g")
             .config("spark.sql.shuffle.partitions", "8")
             .config("spark.sql.session.timeZone", "UTC")
             .config("spark.ui.enabled", "false")
             .enableHiveSupport().getOrCreate())
    spark.sparkContext.setLogLevel("ERROR")

    subs = {"RAW_PATH": "file://" + os.path.abspath(a.raw),
            "ZONES_PATH": "file://" + os.path.abspath(a.zones)}
    for name in ("01_ddl.sql", "02_load_star.sql", "03_marts.sql"):
        print(name)
        run_script(spark, os.path.join(ROOT, "sql", name), subs)

    spark.sql("USE taxi_dwh")
    raw_n = spark.table("raw_trips").count()
    fact_n = spark.table("fact_trip").count()
    print(f"raw: {raw_n:,}  fact: {fact_n:,}  отброшено при очистке: {raw_n - fact_n:,} "
          f"({(raw_n - fact_n) / raw_n:.2%})")
    for t in ("dim_date", "dim_hour", "dim_zone", "dim_payment",
              "mart_revenue_hour_zone", "mart_daily", "mart_payment_borough"):
        print(f"{t:26s} {spark.table(t).count():>10,}")
    spark.stop()


if __name__ == "__main__":
    main()
