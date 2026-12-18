FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt && useradd -m studio
COPY backend backend
COPY web web
USER studio
ENV SQLITE_PATH=/home/studio/studio.sqlite
EXPOSE 8000
HEALTHCHECK --interval=30s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health')"
CMD ["uvicorn","backend.main:app","--host","0.0.0.0","--port","8000"]
