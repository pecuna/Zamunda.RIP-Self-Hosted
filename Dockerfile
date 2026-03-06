FROM python:3.11-slim

WORKDIR /app

COPY app/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/main.py .
COPY app/static ./static
COPY app/templates ./templates
COPY run.py .

EXPOSE 8000

CMD ["python", "run.py"]
