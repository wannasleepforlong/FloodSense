@echo off

start cmd /k "cd backend && .venv\Scripts\activate && uvicorn app:app --reload"

start cmd /k "cd frontend && npm run dev"