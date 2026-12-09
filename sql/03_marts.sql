-- Витрины данных (предагрегаты поверх звезды). Строятся и пересобираются целиком.
USE taxi_dwh;

-- Витрина 1: выручка и средний чек по месяцам, типу дня, часам и зонам посадки.
-- Зерно: месяц x (будни/выходные) x час x зона посадки.
DROP TABLE IF EXISTS mart_revenue_hour_zone;
CREATE TABLE mart_revenue_hour_zone USING parquet AS
SELECT d.year,
       d.month,
       d.is_weekend,
       f.hour_key                                  AS hour,
       z.zone_key                                  AS pu_zone_key,
       z.zone                                      AS pu_zone,
       z.borough                                   AS pu_borough,
       COUNT(*)                                    AS trips,
       ROUND(SUM(f.total_amount), 2)               AS revenue,
       ROUND(SUM(f.total_amount) / COUNT(*), 2)    AS avg_check,
       ROUND(SUM(f.tip_amount), 2)                 AS tips,
       ROUND(AVG(f.trip_distance), 3)              AS avg_distance,
       ROUND(AVG(f.trip_duration_min), 2)          AS avg_duration_min
FROM fact_trip f
JOIN dim_date d ON f.date_key    = d.date_key
JOIN dim_zone z ON f.pu_zone_key = z.zone_key
GROUP BY d.year, d.month, d.is_weekend, f.hour_key, z.zone_key, z.zone, z.borough;

-- Витрина 2: динамика по дням (для линейного графика спроса).
DROP TABLE IF EXISTS mart_daily;
CREATE TABLE mart_daily USING parquet AS
SELECT d.full_date,
       d.month,
       d.day_of_week,
       d.is_weekend,
       COUNT(*)                                  AS trips,
       ROUND(SUM(f.total_amount), 2)             AS revenue,
       ROUND(SUM(f.total_amount) / COUNT(*), 2)  AS avg_check
FROM fact_trip f
JOIN dim_date d ON f.date_key = d.date_key
GROUP BY d.full_date, d.month, d.day_of_week, d.is_weekend;

-- Витрина 3: структура оплаты по районам.
DROP TABLE IF EXISTS mart_payment_borough;
CREATE TABLE mart_payment_borough USING parquet AS
SELECT z.borough                                 AS pu_borough,
       p.payment_name,
       COUNT(*)                                  AS trips,
       ROUND(SUM(f.total_amount), 2)             AS revenue,
       ROUND(SUM(f.tip_amount), 2)               AS tips
FROM fact_trip f
JOIN dim_zone z    ON f.pu_zone_key = z.zone_key
JOIN dim_payment p ON f.payment_key = p.payment_key
GROUP BY z.borough, p.payment_name;
