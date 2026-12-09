FROM apache/superset:4.1.1
USER root
# драйвер для подключения к Spark Thrift Server (hive://)
RUN pip install --no-cache-dir pyhive thrift thrift-sasl sasl || \
    (. /app/.venv/bin/activate && uv pip install pyhive thrift thrift-sasl)
COPY superset_config.py /app/pythonpath/superset_config.py
USER superset
