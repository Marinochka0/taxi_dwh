# Курсовой проект: мини-хранилище и BI для поездок такси (Spark + Superset)

    pip install pyspark pandas pyarrow numpy matplotlib
    python data/generate_data.py --rows 2000000          # или положите реальные yellow_tripdata_*.parquet в data/raw/trips
    python etl/load_dwh.py                               # DDL -> звезда -> витрины
    python bench/benchmark.py --out bench/results_2m.json
    python report_assets/make_charts.py

Docker (Spark Thrift + Superset): `docker compose up --build`, далее docs/superset_dashboard.md.
