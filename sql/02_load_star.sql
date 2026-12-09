-- Заполнение измерений и факта из RAW. Очистка: убираем нулевые/отрицательные
-- расстояния и тарифы, а также поездки, где высадка раньше посадки.
USE taxi_dwh;

INSERT OVERWRITE TABLE dim_date
SELECT CAST(date_format(d, 'yyyyMMdd') AS INT),
       d,
       year(d), month(d), day(d),
       weekday(d) + 1,
       weekday(d) >= 5
FROM (SELECT explode(sequence(DATE'2024-01-01', DATE'2024-12-31', INTERVAL 1 DAY)) AS d);

INSERT OVERWRITE TABLE dim_hour
SELECT h,
       CASE WHEN h < 6 THEN 'ночь'
            WHEN h < 12 THEN 'утро'
            WHEN h < 18 THEN 'день'
            ELSE 'вечер' END
FROM (SELECT explode(sequence(0, 23)) AS h);

INSERT OVERWRITE TABLE dim_zone
SELECT LocationID, Zone, Borough FROM raw_zones;

INSERT OVERWRITE TABLE dim_payment VALUES
    (1, 'Карта'), (2, 'Наличные'), (3, 'Без оплаты'), (4, 'Спорная');

INSERT OVERWRITE TABLE fact_trip
SELECT monotonically_increasing_id()                                    AS trip_id,
       CAST(date_format(tpep_pickup_datetime, 'yyyyMMdd') AS INT)       AS date_key,
       hour(tpep_pickup_datetime)                                       AS hour_key,
       PULocationID                                                     AS pu_zone_key,
       DOLocationID                                                     AS do_zone_key,
       payment_type                                                     AS payment_key,
       VendorID                                                         AS vendor_id,
       passenger_count,
       tpep_pickup_datetime                                             AS pickup_ts,
       tpep_dropoff_datetime                                            AS dropoff_ts,
       trip_distance,
       (unix_timestamp(tpep_dropoff_datetime)
        - unix_timestamp(tpep_pickup_datetime)) / 60.0                  AS trip_duration_min,
       fare_amount, tip_amount, tolls_amount, total_amount
FROM raw_trips
WHERE trip_distance > 0
  AND fare_amount   > 0
  AND tpep_dropoff_datetime > tpep_pickup_datetime;
