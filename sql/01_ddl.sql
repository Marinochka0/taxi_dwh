-- DDL мини-хранилища (звезда). Движок: Spark SQL, формат хранения Parquet.
-- Подстановки: ${RAW_PATH} и ${ZONES_PATH} задаёт etl/load_dwh.py.

CREATE DATABASE IF NOT EXISTS taxi_dwh;
USE taxi_dwh;

-- ---------- Слой RAW (как пришло из источника) ----------
DROP TABLE IF EXISTS raw_trips;
CREATE TABLE raw_trips (
    VendorID              TINYINT,
    tpep_pickup_datetime  TIMESTAMP,
    tpep_dropoff_datetime TIMESTAMP,
    passenger_count       TINYINT,
    trip_distance         DOUBLE,
    PULocationID          SMALLINT,
    DOLocationID          SMALLINT,
    payment_type          TINYINT,
    fare_amount           DOUBLE,
    extra                 DOUBLE,
    mta_tax               DOUBLE,
    tip_amount            DOUBLE,
    tolls_amount          DOUBLE,
    total_amount          DOUBLE
) USING parquet LOCATION '${RAW_PATH}';

DROP TABLE IF EXISTS raw_zones;
CREATE TABLE raw_zones (
    LocationID INT,
    Zone       STRING,
    Borough    STRING
) USING csv OPTIONS (path '${ZONES_PATH}', header 'true');

-- ---------- Измерения ----------
DROP TABLE IF EXISTS dim_date;
CREATE TABLE dim_date (
    date_key    INT,        -- yyyymmdd
    full_date   DATE,
    year        INT,
    month       INT,
    day         INT,
    day_of_week INT,        -- 1=пн ... 7=вс
    is_weekend  BOOLEAN
) USING parquet;

DROP TABLE IF EXISTS dim_hour;
CREATE TABLE dim_hour (
    hour_key    INT,        -- 0..23
    part_of_day STRING      -- ночь / утро / день / вечер
) USING parquet;

DROP TABLE IF EXISTS dim_zone;
CREATE TABLE dim_zone (
    zone_key INT,           -- = LocationID
    zone     STRING,
    borough  STRING
) USING parquet;

DROP TABLE IF EXISTS dim_payment;
CREATE TABLE dim_payment (
    payment_key  INT,
    payment_name STRING
) USING parquet;

-- ---------- Факт ----------
DROP TABLE IF EXISTS fact_trip;
CREATE TABLE fact_trip (
    trip_id           BIGINT,
    date_key          INT,        -- -> dim_date
    hour_key          INT,        -- -> dim_hour
    pu_zone_key       INT,        -- -> dim_zone (посадка)
    do_zone_key       INT,        -- -> dim_zone (высадка)
    payment_key       INT,        -- -> dim_payment
    vendor_id         INT,
    passenger_count   INT,
    pickup_ts         TIMESTAMP,
    dropoff_ts        TIMESTAMP,
    trip_distance     DOUBLE,
    trip_duration_min DOUBLE,
    fare_amount       DOUBLE,
    tip_amount        DOUBLE,
    tolls_amount      DOUBLE,
    total_amount      DOUBLE
) USING parquet;
