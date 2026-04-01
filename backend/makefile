SHELL := /bin/bash

VENV := .venv
PY := $(VENV)/bin/python

.PHONY: venv deps run minio up clean

venv:
	python3 -m venv $(VENV)
	$(PY) -m pip install -U pip wheel

deps: venv
	$(PY) -m pip install -r requirements.txt
	# фикс для passlib+bcrypt
	$(PY) -m pip install "bcrypt==4.1.2" "passlib[bcrypt]" "python-dotenv"

run:
	# запуск API с .env
	$(PY) -m uvicorn app.main:app --reload --port 4000 --env-file .env

minio:
	# локальный MinIO без docker
	mkdir -p $$HOME/minio-data
	MINIO_ROOT_USER=$${MINIO_ROOT_USER:-admin} \
	MINIO_ROOT_PASSWORD=$${MINIO_ROOT_PASSWORD:-adminadmin} \
	minio server $$HOME/minio-data --address ":9000" --console-address ":9001"

up: deps
	@echo "Now run: make minio (in another terminal) and make run"