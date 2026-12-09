# Spark 4 + Python: ETL (PySpark) и Thrift-сервер для Superset
FROM apache/spark:4.0.0-scala2.13-java17-python3-ubuntu
USER root
RUN pip3 install --no-cache-dir pandas pyarrow numpy
USER spark
WORKDIR /opt/project
