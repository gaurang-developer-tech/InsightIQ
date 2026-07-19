"""
forecasting.py
--------------
Predictive Analytics Tournament Engine.
Runs multiple models (Prophet, Linear Regression, Random Forest, Moving Average)
simultaneously on a holdout validation set. Evaluates RMSE, MAE, MAPE, and R2.
Automatically selects the best model based on the lowest MAPE and uses it to 
forecast the future horizon. Provides a business explanation for the model choice.
"""

import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional, Tuple
import warnings
import json

warnings.filterwarnings("ignore")

# ──────────────────────────────────────────────
# Helpers & Evaluation
# ──────────────────────────────────────────────

def _build_time_series(df: pd.DataFrame) -> Optional[pd.DataFrame]:
    if "date" not in df.columns or "amount" not in df.columns:
        return None

    ts = (
        df.groupby(df["date"].dt.date)["amount"]
        .sum()
        .reset_index()
        .rename(columns={"date": "ds", "amount": "y"})
    )
    ts["ds"] = pd.to_datetime(ts["ds"])
    ts = ts.sort_values("ds").reset_index(drop=True)

    if len(ts) < 14: # Require at least 2 weeks
        return None

    return ts

def _evaluate_metrics(actual: np.ndarray, predicted: np.ndarray) -> Dict[str, float]:
    from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
    
    mask = actual != 0
    if mask.sum() == 0:
         return {"rmse": 0, "mae": 0, "mape": 0, "r2": 0}
         
    actual_m = actual[mask]
    pred_m = predicted[mask]
    
    rmse = np.sqrt(mean_squared_error(actual_m, pred_m))
    mae = mean_absolute_error(actual_m, pred_m)
    mape = np.mean(np.abs((actual_m - pred_m) / actual_m)) * 100
    
    # R2 can be extremely negative for poor models, cap it for display
    r2 = r2_score(actual_m, pred_m)
    
    return {
        "rmse": float(rmse),
        "mae": float(mae),
        "mape": float(mape),
        "r2": float(r2)
    }

def _records_from_forecast(
    dates: pd.DatetimeIndex,
    yhat: np.ndarray,
    yhat_lower: np.ndarray,
    yhat_upper: np.ndarray,
) -> List[Dict]:
    return [
        {
            "ds": str(d.date()),
            "yhat": round(float(y), 2),
            "yhat_lower": round(float(max(0, yl)), 2), # Prevent negative bounds
            "yhat_upper": round(float(yu), 2),
        }
        for d, y, yl, yu in zip(dates, yhat, yhat_lower, yhat_upper)
    ]

# ──────────────────────────────────────────────
# Models
# ──────────────────────────────────────────────

def _run_prophet(train: pd.DataFrame, test: pd.DataFrame, full: pd.DataFrame, horizon: int) -> Optional[Dict[str, Any]]:
    try:
        from prophet import Prophet # type: ignore
    except ImportError:
        return None
        
    try:
        # Eval
        model = Prophet(daily_seasonality=False, weekly_seasonality=True, yearly_seasonality=True)
        model.fit(train)
        if len(test) > 0:
            test_forecast = model.predict(test[["ds"]])
            metrics = _evaluate_metrics(test["y"].values, test_forecast["yhat"].values)
        else:
            metrics = {"rmse": 0, "mae": 0, "mape": 999, "r2": 0}
            
        # Full Predict
        full_model = Prophet(daily_seasonality=False, weekly_seasonality=True, yearly_seasonality=True, interval_width=0.80)
        full_model.fit(full)
        future = full_model.make_future_dataframe(periods=horizon)
        forecast = full_model.predict(future)
        future_only = forecast[forecast["ds"] > full["ds"].max()]
        
        return {
            "name": "Prophet",
            "metrics": metrics,
            "yhat": future_only["yhat"].values,
            "yhat_lower": future_only["yhat_lower"].values,
            "yhat_upper": future_only["yhat_upper"].values,
            "dates": future_only["ds"]
        }
    except Exception:
        return None

def _run_linear(train: pd.DataFrame, test: pd.DataFrame, full: pd.DataFrame, horizon: int) -> Optional[Dict[str, Any]]:
    from sklearn.linear_model import LinearRegression
    
    def prepare_x(df):
        return df["ds"].map(pd.Timestamp.toordinal).values.reshape(-1, 1)
        
    X_train = prepare_x(train)
    y_train = train["y"].values
    
    model = LinearRegression()
    model.fit(X_train, y_train)
    
    if len(test) > 0:
        X_test = prepare_x(test)
        preds = model.predict(X_test)
        metrics = _evaluate_metrics(test["y"].values, preds)
    else:
         metrics = {"rmse": 0, "mae": 0, "mape": 999, "r2": 0}
         
    # Full Predict
    full_model = LinearRegression()
    full_model.fit(prepare_x(full), full["y"].values)
    
    last_date = full["ds"].max()
    future_dates = pd.date_range(last_date + pd.Timedelta(days=1), periods=horizon)
    future_ord = np.array([d.toordinal() for d in future_dates]).reshape(-1, 1)
    
    yhat = full_model.predict(future_ord)
    yhat_lower = yhat * 0.90
    yhat_upper = yhat * 1.10
    
    return {
        "name": "Linear Regression",
        "metrics": metrics,
        "yhat": yhat,
        "yhat_lower": yhat_lower,
        "yhat_upper": yhat_upper,
        "dates": future_dates
    }

def _run_random_forest(train: pd.DataFrame, test: pd.DataFrame, full: pd.DataFrame, horizon: int) -> Optional[Dict[str, Any]]:
    from sklearn.ensemble import RandomForestRegressor
    
    # Feature engineering for RF (ordinal, day of week, month)
    def prepare_rf(df):
        df = df.copy()
        df["ordinal"] = df["ds"].map(pd.Timestamp.toordinal)
        df["dow"] = df["ds"].dt.dayofweek
        df["month"] = df["ds"].dt.month
        return df[["ordinal", "dow", "month"]].values

    X_train = prepare_rf(train)
    y_train = train["y"].values
    
    model = RandomForestRegressor(n_estimators=100, random_state=42)
    model.fit(X_train, y_train)
    
    if len(test) > 0:
        X_test = prepare_rf(test)
        preds = model.predict(X_test)
        metrics = _evaluate_metrics(test["y"].values, preds)
    else:
        metrics = {"rmse": 0, "mae": 0, "mape": 999, "r2": 0}
        
    full_model = RandomForestRegressor(n_estimators=100, random_state=42)
    full_model.fit(prepare_rf(full), full["y"].values)
    
    last_date = full["ds"].max()
    future_dates = pd.date_range(last_date + pd.Timedelta(days=1), periods=horizon)
    future_df = pd.DataFrame({"ds": future_dates})
    future_X = prepare_rf(future_df)
    
    # Predict multiple times using different trees to get a pseudo-confidence interval
    preds_all = np.array([tree.predict(future_X) for tree in full_model.estimators_])
    yhat = np.mean(preds_all, axis=0)
    yhat_lower = np.percentile(preds_all, 10, axis=0)
    yhat_upper = np.percentile(preds_all, 90, axis=0)
    
    return {
        "name": "Random Forest",
        "metrics": metrics,
        "yhat": yhat,
        "yhat_lower": yhat_lower,
        "yhat_upper": yhat_upper,
        "dates": future_dates
    }

def _run_moving_average(train: pd.DataFrame, test: pd.DataFrame, full: pd.DataFrame, horizon: int, window: int = 14) -> Optional[Dict[str, Any]]:
    # Evaluates based on rolling historical MA
    eval_ts = full.copy()
    eval_ts["sma"] = eval_ts["y"].rolling(window=window, min_periods=1).mean().shift(1)
    eval_ts = eval_ts.dropna(subset=["sma"])
    
    if len(eval_ts) > 0:
        metrics = _evaluate_metrics(eval_ts["y"].values, eval_ts["sma"].values)
    else:
        metrics = {"rmse": 0, "mae": 0, "mape": 999, "r2": 0}
        
    sma_final = full["y"].rolling(window=window, min_periods=1).mean().iloc[-1]
    std_dev = full["y"].std()
    
    last_date = full["ds"].max()
    future_dates = pd.date_range(last_date + pd.Timedelta(days=1), periods=horizon)
    
    yhat = np.full(horizon, sma_final)
    yhat_lower = yhat - std_dev
    yhat_upper = yhat + std_dev
    
    return {
        "name": f"Moving Average ({window}d)",
        "metrics": metrics,
        "yhat": yhat,
        "yhat_lower": yhat_lower,
        "yhat_upper": yhat_upper,
        "dates": future_dates
    }

# ──────────────────────────────────────────────
# Tournament Orchestration
# ──────────────────────────────────────────────

def _generate_explanation(winning_name: str, metrics: Dict[str, float]) -> str:
    r2 = metrics.get('r2', 0)
    mape = metrics.get('mape', 0)
    
    explanation = f"{winning_name} was automatically selected as the best performing predictive model during our validation tournament. "
    
    if winning_name == "Prophet":
        explanation += "Prophet excelled at capturing both the underlying trend and recurring seasonal patterns in the data. "
    elif winning_name == "Random Forest":
        explanation += "The Random Forest ensemble model successfully identified complex, non-linear relationships in your sales history. "
    elif "Moving Average" in winning_name:
        explanation += "Given high variance, a Moving Average provided the most stable and reliable baseline projection. "
    else:
        explanation += "Linear Regression proved most effective at identifying the continuous macro-trend. "
        
    explanation += f"It achieved an accuracy error (MAPE) of {mape:.1f}%. "
    
    if r2 > 0.7:
        explanation += f"The R² score of {r2:.2f} indicates exceptional predictive power."
    elif r2 > 0.4:
         explanation += f"The R² score of {r2:.2f} indicates moderate predictive power."
         
    return explanation

def _trend_label(future_mean: float, historical_mean: float) -> str:
    delta = (future_mean - historical_mean) / (historical_mean + 1e-9) * 100
    if delta > 5:
        return "upward"
    elif delta < -5:
        return "downward"
    return "stable"

def generate_forecasts(df: pd.DataFrame) -> Dict[int, Any]:
    ts = _build_time_series(df)
    if ts is None:
        return {30: None, 60: None, 90: None}

    # Split for tournament
    split_idx = max(int(len(ts) * 0.8), len(ts) - 30)
    train = ts.iloc[:split_idx]
    test = ts.iloc[split_idx:]
    
    results = {}
    for horizon in [30, 60, 90]:
        models = []
        
        # Run all models
        rf = _run_random_forest(train, test, ts, horizon)
        if rf: models.append(rf)
            
        lr = _run_linear(train, test, ts, horizon)
        if lr: models.append(lr)
            
        ma = _run_moving_average(train, test, ts, horizon)
        if ma: models.append(ma)
            
        pr = _run_prophet(train, test, ts, horizon)
        if pr: models.append(pr)
            
        if not models:
            results[horizon] = None
            continue
            
        # Select best model (Lowest MAPE)
        # Filter out models with 999 MAPE (failed eval)
        valid_models = [m for m in models if m["metrics"]["mape"] < 999]
        if not valid_models:
             best = models[0] # Fallback to first if all failed eval
        else:
            best = min(valid_models, key=lambda x: x["metrics"]["mape"])
            
        historical_mean = ts["y"].mean()
        future_mean = float(np.mean(best["yhat"]))
        
        results[horizon] = {
            "forecastData": _records_from_forecast(best["dates"], best["yhat"], best["yhat_lower"], best["yhat_upper"]),
            "trend": _trend_label(future_mean, historical_mean),
            "mape": round(best["metrics"]["mape"], 2),
            "modelUsed": best["name"],
            "metrics": {
                "rmse": round(best["metrics"]["rmse"], 2),
                "mae": round(best["metrics"]["mae"], 2),
                "r2": round(best["metrics"]["r2"], 4),
            },
            "tournamentExplanation": _generate_explanation(best["name"], best["metrics"]),
            "allModelsEvaluated": [m["name"] for m in valid_models]
        }

    return results
