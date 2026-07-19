"""
nlp.py
------
Natural Language to SQL engine using Google Gemini (new google-genai SDK).
Translates user questions into SQL, runs them against the Postgres DB,
and uses the LLM to explain the results and recommend a chart type.
"""

import os
import re
import json
import logging
from typing import Dict, Any
import pandas as pd
from sqlalchemy import create_engine, text

# Fallback/Mock responses if no API key is provided
MOCK_RESPONSE = {
    "query": "SELECT product_name, SUM(amount) as total_revenue FROM sales_data WHERE dataset_id = 'mock' GROUP BY product_name ORDER BY total_revenue DESC LIMIT 5",
    "data": [
        {"product_name": "Premium Widget", "total_revenue": 15000},
        {"product_name": "Standard Widget", "total_revenue": 12000},
        {"product_name": "Economy Widget", "total_revenue": 8000}
    ],
    "explanation": "To enable real Natural Language Analytics, please add your GEMINI_API_KEY to the data-processing/.env file.",
    "chartType": "bar"
}

# Fallback sequence of models. High limit first, then reliable fallbacks.
GEMINI_MODELS = [
    "gemini-3.1-flash-lite", # 500 RPD
    "gemini-3.5-flash",      # 20 RPD
    "gemini-flash-latest"    # Fallback
]


def _get_db_engine():
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        raise ValueError("DATABASE_URL environment variable is not set.")
    if db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql://", 1)
    return create_engine(db_url)


def _get_schema_context() -> str:
    """Provides the LLM with the DB schema context — exact column names from the database."""
    return '''
Table: sales_data  (PostgreSQL, camelCase column names that MUST be double-quoted)

EXACT Column Names (copy these exactly, with double-quotes as shown):
- id                  TEXT, Primary Key
- "datasetId"         TEXT, NOT NULL  -- always filter by this
- date                TIMESTAMP, NOT NULL
- "customerId"        TEXT, NOT NULL
- "productCategory"   TEXT, NOT NULL  -- e.g. "Furniture", "Technology"
- "productName"       TEXT, nullable
- "subCategory"       TEXT, nullable
- amount              NUMERIC(12,2), NOT NULL  -- this is revenue
- region              TEXT, NOT NULL
- country             TEXT, nullable
- city                TEXT, nullable
- state               TEXT, nullable
- quantity            INTEGER, nullable
- discount            NUMERIC(5,4), nullable  -- 0.0 to 1.0
- profit              NUMERIC(12,2), nullable
- "shippingCost"      NUMERIC(10,2), nullable
- "orderPriority"     TEXT, nullable

CRITICAL RULES — follow exactly:
1. ALWAYS include WHERE "datasetId" = \'{dataset_id}\' in every query.
2. ALL camelCase columns (datasetId, customerId, productCategory, productName, subCategory, shippingCost, orderPriority) MUST be wrapped in double-quotes in the SQL.
3. Columns that do NOT need quoting: id, date, amount, region, country, city, state, quantity, discount, profit.
4. Group by categorical columns. Order by aggregates DESC for top/best queries.
5. Use LIMIT 10 unless asked for all.
6. Use standard PostgreSQL syntax only.
7. Return ONLY the raw SQL — no markdown, no backticks, no explanation.

EXAMPLE of correct SQL:
SELECT "productCategory", SUM(profit) AS total_profit
FROM sales_data
WHERE "datasetId" = \'{dataset_id}\'
GROUP BY "productCategory"
ORDER BY total_profit DESC
LIMIT 10;
'''



def _extract_sql(raw: str) -> str:
    """Extracts SQL from markdown code blocks if present."""
    match = re.search(r'```sql\s*(.*?)\s*```', raw, re.IGNORECASE | re.DOTALL)
    if match:
        return match.group(1).strip()
    return raw.strip().replace("```", "")


def process_nl_query(question: str, dataset_id: str) -> Dict[str, Any]:
    api_key = os.environ.get("GEMINI_API_KEY")

    if not api_key:
        logging.warning("GEMINI_API_KEY not set — returning mock response")
        return MOCK_RESPONSE

    try:
        from google import genai
        import time

        client = genai.Client(api_key=api_key)

        def call_model(prompt: str) -> str:
            """Call models with automatic fallback on rate limits or errors."""
            last_error = None
            for model_name in GEMINI_MODELS:
                logging.info("Attempting model: %s", model_name)
                try:
                    resp = client.models.generate_content(
                        model=model_name,
                        contents=prompt,
                    )
                    return resp.text
                except Exception as e:
                    err_str = str(e)
                    last_error = err_str
                    logging.warning("Model %s failed: %s", model_name, err_str[:150])
                    # If it's a 429, try the next model immediately
                    if '429' in err_str or 'RESOURCE_EXHAUSTED' in err_str:
                        continue
                    # For other transient errors, wait briefly then try next model
                    time.sleep(1)
            
            # If all models failed, raise the last error
            raise Exception(f"All fallback models failed. Last error: {last_error}")

        # ── Step 1: Generate SQL ──────────────────────────────────────
        schema_context = _get_schema_context().replace("{dataset_id}", dataset_id)
        sql_prompt = f"""You are an expert PostgreSQL data analyst.
Based on the following schema, write a single SQL query to answer the user's question.
Return ONLY the raw SQL query — no markdown, no explanation, no backticks.

{schema_context}

User Question: {question}
"""
        raw_sql = _extract_sql(call_model(sql_prompt))
        logging.info("Generated SQL: %s", raw_sql)

        # ── Step 2: Execute SQL ───────────────────────────────────────
        engine = _get_db_engine()
        with engine.connect() as conn:
            forbidden = ["DROP", "DELETE", "UPDATE", "INSERT", "ALTER", "TRUNCATE"]
            if any(word in raw_sql.upper() for word in forbidden):
                raise ValueError("Generated SQL contains forbidden modification commands.")

            result = conn.execute(text(raw_sql))
            rows = [dict(row._mapping) for row in result]

        # ── Serialize all non-JSON-safe types ────────────────────────
        from decimal import Decimal
        import uuid, datetime as dt

        def _safe(v):
            if v is None:
                return None
            if isinstance(v, Decimal):
                return float(v)
            if isinstance(v, (dt.datetime, dt.date)):
                return v.isoformat()
            if isinstance(v, uuid.UUID):
                return str(v)
            if isinstance(v, bytes):
                return v.decode("utf-8", errors="replace")
            return v

        rows = [{k: _safe(v) for k, v in row.items()} for row in rows]

        # ── Step 3: Generate explanation & chart type ─────────────────
        data_sample = json.dumps(rows[:5])

        explain_prompt = f"""You are an expert Business Intelligence analyst.
The user asked: "{question}"
The SQL executed: "{raw_sql}"
The data returned (up to 5 rows): {data_sample}

1. Provide a brief, professional business explanation (1-2 sentences).
2. Recommend the best chart type. Choose exactly one from: ["bar", "line", "pie", "table"].

Respond in this exact JSON format (no markdown):
{{
    "explanation": "Your explanation here.",
    "chartType": "bar"
}}
"""
        exp_text = call_model(explain_prompt).strip()
        try:
            match = re.search(r'```(?:json)?\s*(.*?)\s*```', exp_text, re.IGNORECASE | re.DOTALL)
            if match:
                exp_text = match.group(1).strip()
            exp_data = json.loads(exp_text)
        except Exception:
            exp_data = {"explanation": "Here is the data for your query.", "chartType": "table"}

        return {
            "query": raw_sql,
            "data": rows,
            "explanation": exp_data.get("explanation", "Here is the data you requested."),
            "chartType": exp_data.get("chartType", "table").lower(),
        }

    except Exception as e:
        err_str = str(e)
        logging.exception("Error in NLP processing")
        # Give user-friendly messages
        if '429' in err_str or 'RESOURCE_EXHAUSTED' in err_str:
            msg = "The AI model is temporarily rate-limited. Please wait 30 seconds and try again."
        elif 'NOT_FOUND' in err_str or '404' in err_str:
            msg = "The AI model is currently unavailable. Please try again shortly."
        elif 'PERMISSION_DENIED' in err_str or '403' in err_str:
            msg = "Invalid API key. Please check your GEMINI_API_KEY configuration."
        else:
            msg = f"AI analysis error: {err_str[:200]}"
        return {
            "query": "",
            "data": [],
            "explanation": msg,
            "chartType": "table",
            "error": True,
        }
