"""
main.py
-------
FastAPI application for the InsightIQ analytics microservice.

Endpoints:
  POST /process-csv   — Full ETL pipeline, returns structured JSON to Node.js
  POST /analyze       — Profile + stats only (no data insertion)
  POST /forecast      — Forecast from pre-aggregated time-series JSON
  GET  /health        — Health check with version info
"""

import io
import json
import shutil
import tempfile
import os
import logging
from datetime import datetime

env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
if os.path.exists(env_path):
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#"):
                try:
                    key, val = line.split("=", 1)
                    os.environ[key.strip()] = val.strip()
                except ValueError:
                    pass

from typing import Optional

from fastapi import FastAPI, UploadFile, File, HTTPException, Body, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import pandas as pd
from sqlalchemy import text

from .processor import process_csv

logger = logging.getLogger("uvicorn.error")

app = FastAPI(
    title="InsightIQ Analytics Service",
    description="Data processing, profiling, forecasting, and business intelligence microservice",
    version="1.0.0",
)

# CORS — Node.js backend calls this service
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Locked down via network rules in production
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


# ──────────────────────────────────────────────
# Health check
# ──────────────────────────────────────────────

@app.get("/health")
def health_check():
    """
    GET /health
    Returns service status and available ML libraries.
    """
    libraries = {}
    for lib in ["pandas", "numpy", "scikit-learn", "prophet", "scipy"]:
        try:
            if lib == "scikit-learn":
                import sklearn
                libraries[lib] = sklearn.__version__
            elif lib == "prophet":
                try:
                    import prophet
                    libraries[lib] = getattr(prophet, "__version__", "installed")
                except ImportError:
                    import fbprophet
                    libraries[lib] = "fbprophet installed"
            else:
                mod = __import__(lib)
                libraries[lib] = getattr(mod, "__version__", "installed")
        except ImportError:
            libraries[lib] = "not installed"

    return {
        "status": "healthy",
        "version": "1.0.0",
        "libraries": libraries,
    }


# ──────────────────────────────────────────────
# Full ETL pipeline
# ──────────────────────────────────────────────

@app.post("/process-csv")
async def process_csv_endpoint(file: UploadFile = File(...)):
    """
    POST /process-csv

    Accepts a CSV or Excel file, runs the full ETL pipeline:
      preprocessing → cleaning → profiling → statistics → forecasting → insights

    Returns structured JSON for Node.js to:
      - Store cleanedData in SalesData table (Prisma createMany)
      - Store profile in DataProfile
      - Store columnStats in ColumnStat
      - Store forecasts in Forecast
      - Store insights in BusinessInsight
      - Store correlations in CorrelationMatrix

    NO database writes occur in this service.
    """
    # Validate file type
    if file.filename:
        ext = os.path.splitext(file.filename)[1].lower()
        if ext not in {".csv", ".xlsx", ".xls"}:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type '{ext}'. Accepted: .csv, .xlsx, .xls",
            )

    # Save to a temp file (FastAPI streams uploads)
    suffix = os.path.splitext(file.filename)[1] if file.filename else ".csv"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        result = process_csv(tmp_path)
        return result
    except Exception as exc:
        logger.exception("Error in process_csv_endpoint")
        raise HTTPException(status_code=500, detail=str(exc))
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# ──────────────────────────────────────────────
# Analyze only (no data insertion)
# ──────────────────────────────────────────────

@app.post("/analyze")
async def analyze_endpoint(file: UploadFile = File(...)):
    """
    POST /analyze

    Like /process-csv but does NOT return cleanedData.
    Useful for previewing a dataset's quality profile before committing to upload.
    Returns: profile, statistics, insights (no cleanedData, no forecasts for speed).
    """
    suffix = os.path.splitext(file.filename)[1] if file.filename else ".csv"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        result = process_csv(tmp_path)

        # Strip cleanedData and forecasts for fast preview
        result.pop("cleanedData", None)
        result.pop("forecasts", None)
        return result
    except Exception as exc:
        logger.exception("Error in analyze_endpoint")
        raise HTTPException(status_code=500, detail=str(exc))
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# ──────────────────────────────────────────────
# Forecast from aggregated time-series
# ──────────────────────────────────────────────

class ForecastRequest(BaseModel):
    """
    Pre-aggregated daily time-series data from the DB.
    Node.js queries SalesData and sends the aggregated series here.
    """
    timeSeries: list   # [{ "date": "2024-01-01", "revenue": 1234.56 }, ...]
    horizon: int = 90  # days to forecast


@app.post("/forecast")
async def forecast_endpoint(body: ForecastRequest):
    """
    POST /forecast

    Accepts a pre-aggregated time-series (from DB query) and returns
    a forecast without requiring re-upload of the full file.
    """
    from .modules.forecasting import _build_time_series, _forecast_prophet, _forecast_linear

    if len(body.timeSeries) < 10:
        raise HTTPException(
            status_code=400,
            detail="At least 10 data points required for forecasting.",
        )

    try:
        ts = pd.DataFrame(body.timeSeries)
        ts = ts.rename(columns={"date": "ds", "revenue": "y"})
        ts["ds"] = pd.to_datetime(ts["ds"])
        ts["y"] = pd.to_numeric(ts["y"], errors="coerce")
        ts = ts.dropna().sort_values("ds").reset_index(drop=True)

        result = _forecast_prophet(ts, body.horizon)
        if result is None:
            result = _forecast_linear(ts, body.horizon)

        return {
            "status": "success",
            "horizon": body.horizon,
            "forecast": result,
        }
    except Exception as exc:
        logger.exception("Error in forecast_endpoint")
        raise HTTPException(status_code=500, detail=str(exc))
# ──────────────────────────────────────────────
# Natural Language Analytics
# ──────────────────────────────────────────────

class NLPRequest(BaseModel):
    datasetId: str
    question: str

@app.post("/ask")
async def ask_endpoint(body: NLPRequest):
    """
    POST /ask
    Translates a natural language question into SQL, runs it against the DB,
    and returns the data + AI-generated business explanation.
    """
    from .modules.nlp import process_nl_query
    
    if not body.datasetId or not body.question:
        raise HTTPException(status_code=400, detail="datasetId and question are required.")
        
    try:
        result = process_nl_query(body.question, body.datasetId)
        if result.get("error"):
            raise HTTPException(status_code=500, detail=result.get("explanation"))
        return result
    except Exception as exc:
        logger.exception("Error in ask_endpoint")
        raise HTTPException(status_code=500, detail=str(exc))

# ──────────────────────────────────────────────
# What-If Scenario Analysis
# ──────────────────────────────────────────────

class ScenarioRequest(BaseModel):
    datasetId: str
    price_adjustment_pct: float = 0.0
    discount_adjustment_pct: float = 0.0
    advertising_spend_increase: float = 0.0
    demand_elasticity: float = -1.0

@app.post("/scenario")
async def scenario_endpoint(body: ScenarioRequest):
    """
    POST /scenario
    Simulates business decisions on revenue, margin, and profit.
    """
    from .modules.scenario import simulate_scenario
    from .modules.nlp import _get_db_engine
    
    try:
        engine = _get_db_engine()
        query = text('SELECT * FROM sales_data WHERE "datasetId" = :datasetId')
        df = pd.read_sql(query, engine, params={"datasetId": body.datasetId})
        
        if len(df) == 0:
            raise HTTPException(status_code=404, detail="Dataset not found or empty.")
            
        params = body.dict(exclude={"datasetId"})
        result = simulate_scenario(df, params)
        
        if result.get("error"):
            raise HTTPException(status_code=400, detail=result.get("error"))
            
        return result
    except Exception as exc:
        logger.exception("Error in scenario_endpoint")
        raise HTTPException(status_code=500, detail=str(exc))


# ──────────────────────────────────────────────
# Executive PDF Report Generator
# ──────────────────────────────────────────────

@app.post("/generate-report")
async def generate_report_endpoint(
    file: UploadFile = File(default=None),
    datasetId: str = Query(default=None),
    datasetName: str = Query(default="Sales Dataset"),
    userName: str = Query(default=""),
    companyName: str = Query(default=""),
    fileName: str = Query(default=""),
):
    """
    POST /generate-report

    Generates a professional 2-page Executive Sales Summary PDF.

    Accepts EITHER:
      - A raw CSV/Excel file upload (multipart form-data)
      - A `datasetId` query param to pull data from the PostgreSQL DB

    Returns the PDF as a streaming file download.
    """
    from .modules.report_generator import generate_report
    from .modules.preprocessing import preprocess

    df: pd.DataFrame | None = None

    # ── Path 1: Live file upload ────────────────────────────────
    if file is not None:
        try:
            content = await file.read()
            ext = (file.filename or "").rsplit(".", 1)[-1].lower()
            if ext in ("xlsx", "xls"):
                raw_df = pd.read_excel(io.BytesIO(content))
            else:
                raw_df = pd.read_csv(io.BytesIO(content))
            df, _, _ = preprocess(raw_df)
            dataset_name = file.filename or datasetName
        except Exception as exc:
            logger.error("Failed to parse uploaded file: %s", exc)
            raise HTTPException(status_code=400,
                                detail=f"Could not parse file: {exc}")

    # ── Path 2: Pull from DB by datasetId ───────────────────────
    elif datasetId:
        try:
            from .modules.nlp import _get_db_engine
            engine = _get_db_engine()
            query  = text('SELECT * FROM sales_data WHERE "datasetId" = :datasetId')
            df     = pd.read_sql(query, engine, params={"datasetId": datasetId})
            if df.empty:
                raise HTTPException(status_code=404,
                                    detail="Dataset not found or contains no rows.")
            # Map DB column names → canonical names used by report_generator
            col_map = {
                "amount": "amount", "profit": "profit",
                "productCategory": "product_category",
                "region": "region", "date": "date",
                "quantity": "quantity", "discount": "discount",
                "productName": "product_name",
            }
            df = df.rename(columns={k: v for k, v in col_map.items() if k in df.columns})
            dataset_name = datasetName
        except HTTPException:
            raise
        except Exception as exc:
            logger.exception("Failed to query DB for report: %s", exc)
            raise HTTPException(status_code=500, detail=str(exc))

    else:
        raise HTTPException(
            status_code=422,
            detail="Provide either a file upload or a datasetId query parameter.",
        )

    # ── Generate PDF ─────────────────────────────────────────────
    try:
        pdf_bytes = generate_report(df, dataset_name, userName, companyName, fileName)
    except Exception as exc:
        logger.exception("PDF generation failed")
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {exc}")

    from zoneinfo import ZoneInfo
    ist_time_str = datetime.now(ZoneInfo("Asia/Kolkata")).strftime('%Y%m%d_%H%M%S')
    filename = f"insightiq_report_{ist_time_str}.pdf"
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Length": str(len(pdf_bytes)),
        },
    )
