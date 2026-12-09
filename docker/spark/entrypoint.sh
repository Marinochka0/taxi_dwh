#!/bin/bash
set -e
cd /opt/project/state          # здесь живёт Derby-метастор (metastore_db) и warehouse
if [ ! -d /opt/project/state/warehouse/taxi_dwh.db ]; then
  [ -d /opt/project/data/raw/trips ] || python3 /opt/project/data/generate_data.py \
        --rows "${ROWS:-2000000}" --out /opt/project/data/raw/trips
  python3 /opt/project/etl/load_dwh.py \
        --raw /opt/project/data/raw/trips --zones /opt/project/data/raw/taxi_zone_lookup.csv \
        --warehouse /opt/project/state/warehouse
fi
exec /opt/spark/bin/spark-submit --master "local[*]" --driver-memory 3g \
  --conf spark.sql.warehouse.dir=/opt/project/state/warehouse \
  --class org.apache.spark.sql.hive.thriftserver.HiveThriftServer2 spark-internal \
  --hiveconf hive.server2.thrift.port=10000 --hiveconf hive.server2.thrift.bind.host=0.0.0.0
