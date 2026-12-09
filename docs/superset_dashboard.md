# Дашборд в Superset

1. `docker compose up --build` (первый старт: генерация данных + ETL ≈ 1–2 мин, затем Thrift-сервер).
2. http://localhost:8088, вход admin / admin.
3. Settings → Database Connections → + Database → Apache Hive (или «Other»), SQLAlchemy URI:
   `hive://spark:10000/taxi_dwh`
4. Datasets: `mart_daily`, `mart_revenue_hour_zone`.
5. Чарты:
   - **Динамика спроса** — Line chart, dataset `mart_daily`, X = full_date, метрика SUM(trips).
   - **Профиль по часам** — Line chart, `mart_revenue_hour_zone`, X = hour, метрика SUM(trips), группировка по is_weekend.
   - **Топ-10 зон по выручке** — Bar chart, X = pu_zone, метрика SUM(revenue), сортировка по убыванию, row limit 10.
   - **Выручка и средний чек по районам** — Table/Bar, группировка pu_borough, метрики SUM(revenue) и SUM(revenue)/SUM(trips).
   - Фильтры дашборда: month, is_weekend, pu_borough.
6. Dashboards → собрать из 4 чартов → Export (⋯ → Export) и приложить .zip к работе.
