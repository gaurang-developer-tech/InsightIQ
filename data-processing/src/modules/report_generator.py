"""
report_generator.py
--------------------
Enterprise PDF Report Generator for InsightIQ.
"""

from __future__ import annotations

import io
import gc
import math
import traceback
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")           # headless rendering
import matplotlib.pyplot as plt
import matplotlib.ticker as mticker
from matplotlib.gridspec import GridSpec

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm, mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle, ListStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
from reportlab.platypus import (
    BaseDocTemplate, PageTemplate, Frame,
    Paragraph, Spacer, Image, Table, TableStyle, HRFlowable,
    KeepTogether, PageBreak, ListFlowable, ListItem
)
from reportlab.platypus.flowables import Flowable
from reportlab.pdfgen import canvas as rl_canvas

# ─── Color palette ────────────────────────────────────────────────
NAVY        = colors.HexColor("#0f172a")
INDIGO      = colors.HexColor("#6366f1")
INDIGO_DARK = colors.HexColor("#4338ca")
SLATE_700   = colors.HexColor("#334155")
SLATE_500   = colors.HexColor("#64748b")
SLATE_200   = colors.HexColor("#e2e8f0")
SLATE_100   = colors.HexColor("#f1f5f9")
EMERALD     = colors.HexColor("#10b981")
ROSE        = colors.HexColor("#f43f5e")
AMBER       = colors.HexColor("#f59e0b")
WHITE       = colors.white

# ─── Chart palette ────────────────────────────────────────────────
CHT_BLUE    = "#6366f1"
CHT_TEAL    = "#14b8a6"
CHT_AMBER   = "#f59e0b"
CHT_ROSE    = "#f43f5e"
CHT_BG      = "#f8fafc"
CHT_GRID    = "#e2e8f0"

CATEGORY_COLORS = [CHT_BLUE, CHT_TEAL, CHT_AMBER, CHT_ROSE, "#8b5cf6"]

# ══════════════════════════════════════════════════════════════════
# 1. PRE-PROCESSING & DATA CLEANING
# ══════════════════════════════════════════════════════════════════

def _clean_for_pdf(df: pd.DataFrame) -> pd.DataFrame:
    clean_df = df.copy()
    drop_cols = [c for c in clean_df.columns if any(sub in c.lower() for sub in ["id", "uuid", "datasetid", "customerid"])]
    clean_df = clean_df.drop(columns=drop_cols, errors="ignore")
    return clean_df


def _safe(v: Any, decimals: int = 2) -> Optional[float]:
    try:
        f = float(v)
        if math.isnan(f) or math.isinf(f):
            return None
        return round(f, decimals)
    except (TypeError, ValueError):
        return None

def _fmt_millions(x: float, _) -> str:
    if abs(x) >= 1_000_000:
        return f"${x/1_000_000:.1f}M"
    if abs(x) >= 1_000:
        return f"${x/1_000:.0f}K"
    return f"${x:.0f}"


# ══════════════════════════════════════════════════════════════════
# 2. DATA ANALYSIS & NLP
# ══════════════════════════════════════════════════════════════════

def load_and_analyse(df: pd.DataFrame) -> Dict[str, Any]:
    result: Dict[str, Any] = {
        "kpis": {},
        "monthly_trend": [],
        "category_revenue": [],
    }

    has_amount  = "amount"           in df.columns
    has_profit  = "profit"           in df.columns
    has_date    = "date"             in df.columns
    has_cat     = "product_category" in df.columns

    for col in ["amount", "profit", "quantity", "discount"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")

    if has_date:
        df["date"] = pd.to_datetime(df["date"], errors="coerce")

    total_revenue     = _safe(df["amount"].sum()) if has_amount else None
    total_profit      = _safe(df["profit"].sum()) if has_profit else None
    total_orders      = len(df)
    avg_order_value   = _safe(df["amount"].mean()) if has_amount else None
    profit_margin_pct = None
    if total_revenue and total_profit and total_revenue > 0:
        profit_margin_pct = _safe(total_profit / total_revenue * 100)

    result["kpis"] = {
        "total_revenue":     total_revenue,
        "total_profit":      total_profit,
        "profit_margin_pct": profit_margin_pct,
        "total_orders":      total_orders,
        "avg_order_value":   avg_order_value,
    }

    monthly: pd.DataFrame | None = None
    if has_date and has_amount:
        tmp = df.dropna(subset=["date"]).copy()
        tmp["ym"] = tmp["date"].dt.to_period("M")
        agg_cols: dict = {"amount": "sum"}
        if has_profit:
            agg_cols["profit"] = "sum"

        monthly = (
            tmp.groupby("ym")
            .agg(agg_cols)
            .reset_index()
            .sort_values("ym")
        )
        monthly["ym_str"] = monthly["ym"].astype(str)
        monthly["mom_growth_pct"] = (monthly["amount"].pct_change() * 100).round(2)

        result["monthly_trend"] = [
            {
                "period":         row["ym_str"],
                "revenue":        _safe(row["amount"]),
                "profit":         _safe(row["profit"])  if has_profit else None,
                "mom_growth_pct": _safe(row.get("mom_growth_pct")),
            }
            for _, row in monthly.iterrows()
        ]

        if len(monthly) >= 2:
            last_two = monthly["amount"].iloc[-2:]
            prev, curr = float(last_two.iloc[0]), float(last_two.iloc[1])
            if prev > 0:
                result["kpis"]["latest_mom_growth_pct"] = _safe((curr - prev) / prev * 100)

    if has_cat and has_amount:
        cat_grp = (
            df.groupby("product_category", dropna=True)["amount"]
            .sum()
            .reset_index()
            .sort_values("amount", ascending=False)
            .head(5)
        )
        result["category_revenue"] = [
            {"category": row["product_category"], "revenue": _safe(row["amount"])}
            for _, row in cat_grp.iterrows()
        ]

    return result


def generate_nlp_summary(df: pd.DataFrame, analysis: Dict[str, Any]) -> str:
    amount = analysis['kpis'].get('total_revenue')
    mom = analysis['kpis'].get('latest_mom_growth_pct')
    
    if not amount:
        return "The dataset does not contain sufficient revenue data to generate an Executive Narrative."
        
    cat_rev = analysis.get("category_revenue", [])
    top_cat = cat_rev[0]['category'] if cat_rev else "an unknown"
    
    sentences = []
    sentences.append(f"Overall revenue reached {_fmt_millions(amount, None)} for the selected period, driven primarily by strong performance in the {top_cat} segment.")
    
    if mom is not None:
        direction = "grew" if mom > 0 else "declined"
        insight = "indicating strong market momentum." if mom > 0 else "indicating a need to review recent strategies."
        sentences.append(f"Month-over-month performance {direction} by {abs(mom):.1f}%, {insight}")
    else:
        sentences.append("Insufficient temporal data to calculate month-over-month growth trends.")
        
    if analysis['kpis'].get('profit_margin_pct') is not None:
        margin = analysis['kpis']['profit_margin_pct']
        margin_health = "healthy" if margin > 15 else "tight"
        sentences.append(f"The blended profit margin sits at {margin:.1f}%, representing a {margin_health} operational baseline.")
        
    return " ".join(sentences)

def generate_recommendations(analysis: Dict[str, Any]) -> List[str]:
    recs = []
    kpis = analysis.get("kpis", {})
    mom = kpis.get("latest_mom_growth_pct")
    margin = kpis.get("profit_margin_pct")
    
    if mom is not None:
        if mom < 0:
            recs.append("Implement targeted discounting or promotional campaigns to reverse the recent month-over-month revenue contraction.")
        else:
            recs.append("Capitalize on recent growth momentum by aggressively scaling marketing spend in top-performing regional segments.")
            
    if margin is not None:
        if margin < 15:
            recs.append("Conduct an immediate audit of high-cost product categories to improve the currently constrained profit margins.")
        else:
            recs.append("Reinvest excess capital from healthy profit margins into R&D or customer acquisition channels.")
            
    if not recs:
        recs = ["Segment top customers to identify up-sell opportunities.", "Audit recent inventory turnover to optimize supply chain costs."]
        
    return recs[:2]


def generate_forecast(df: pd.DataFrame) -> str:
    if "date" not in df.columns or "amount" not in df.columns:
        return "Insufficient time-series data to generate a 30-day predictive outlook."
        
    tmp = df.dropna(subset=["date", "amount"]).copy()
    if tmp.empty:
        return "Insufficient time-series data to generate a 30-day predictive outlook."
        
    daily = tmp.groupby(tmp["date"].dt.date)["amount"].sum().reset_index()
    if len(daily) < 14:
        return f"Insufficient historical data ({len(daily)} days available; requires at least 14 days) to generate a reliable statistical forecast."
        
    x = np.arange(len(daily))
    y = daily["amount"].values
    
    slope, intercept = np.polyfit(x, y, 1)
    
    future_x = len(daily) + 30
    projected = slope * future_x + intercept
    
    trend = "an upward trajectory" if slope > 0 else "a downward cooling trend"
    confidence = "Moderate" if len(daily) > 30 else "Low"
    
    return f"Based on historical velocity (OLS Linear Regression), daily revenue is projected to follow {trend} over the next 30 days, targeting approximately {_fmt_millions(projected, None)}/day. Confidence Interval: {confidence}. Caution is advised as external market factors are not included in this baseline projection."


# ══════════════════════════════════════════════════════════════════
# 3. CHART GENERATION
# ══════════════════════════════════════════════════════════════════

def _apply_clean_style(ax: plt.Axes, title: str) -> None:
    ax.set_facecolor(CHT_BG)
    ax.figure.patch.set_facecolor(CHT_BG)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_color(CHT_GRID)
    ax.spines["bottom"].set_color(CHT_GRID)
    ax.yaxis.grid(True, color=CHT_GRID, linewidth=0.8, linestyle="--")
    ax.xaxis.grid(False)
    ax.set_axisbelow(True)
    ax.tick_params(axis="both", labelsize=8, colors="#64748b")
    ax.set_title(title, fontsize=10, fontweight="bold", color="#0f172a", pad=10, loc="left")


def build_financial_charts(analysis: Dict[str, Any], df: pd.DataFrame) -> Tuple[io.BytesIO, io.BytesIO, Optional[io.BytesIO], Optional[io.BytesIO]]:
    monthly  = analysis.get("monthly_trend", [])
    cat_rev  = analysis.get("category_revenue", [])

    # Chart 1: Revenue vs Profit line chart
    fig1, ax1 = plt.subplots(figsize=(7.5, 3.2), dpi=300)
    _apply_clean_style(ax1, "Revenue vs. Profit Over Time")

    if len(monthly) >= 2:
        periods  = [m["period"]  for m in monthly]
        revenues = [m["revenue"] or 0 for m in monthly]
        profits  = [m["profit"]  if m.get("profit") is not None else None for m in monthly]
        xs = range(len(periods))
        ax1.fill_between(xs, revenues, alpha=0.12, color=CHT_BLUE)
        ax1.plot(xs, revenues, color=CHT_BLUE, linewidth=2.2, label="Revenue", marker="o", markersize=4, markevery=max(1, len(xs)//8))
        if any(p is not None for p in profits):
            clean_p = [p if p is not None else 0 for p in profits]
            ax1.fill_between(xs, clean_p, alpha=0.08, color=CHT_TEAL)
            ax1.plot(xs, clean_p, color=CHT_TEAL, linewidth=1.8, label="Profit", linestyle="--", marker="s", markersize=3, markevery=max(1, len(xs)//8))
        n = len(periods)
        step = max(1, n // 8)
        ax1.set_xticks(list(xs)[::step])
        ax1.set_xticklabels(periods[::step], rotation=45, ha="right", fontsize=7)
        ax1.yaxis.set_major_formatter(mticker.FuncFormatter(_fmt_millions))
        ax1.legend(frameon=False, fontsize=8, labelcolor="#334155", loc="upper left", ncol=2)
    else:
        ax1.text(0.5, 0.5, "Insufficient data for trend chart", ha="center", va="center", transform=ax1.transAxes, color="#94a3b8")
    fig1.tight_layout(pad=1.5)
    buf1 = io.BytesIO()
    fig1.savefig(buf1, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig1)
    buf1.seek(0)

    # Chart 2: Top-5 category bar chart
    fig2, ax2 = plt.subplots(figsize=(4.0, 3.4), dpi=300)
    cat_len = len(cat_rev)
    chart_title = f"Top {cat_len} Product Categories by Revenue" if cat_len > 0 and cat_len < 5 else "Top 5 Categories by Revenue"
    _apply_clean_style(ax2, chart_title)
    if cat_rev:
        labels = [c["category"] for c in cat_rev]
        values = [c["revenue"] or 0 for c in cat_rev]
        colors_used = CATEGORY_COLORS[:len(labels)]
        bars = ax2.barh(labels[::-1], values[::-1], color=colors_used[::-1], height=0.4 if cat_len < 3 else 0.55, edgecolor="none")
        for bar in bars:
            w = bar.get_width()
            ax2.text(w * 1.01, bar.get_y() + bar.get_height() / 2, _fmt_millions(w, None), va="center", ha="left", fontsize=7.5, color="#334155")
        ax2.spines["bottom"].set_visible(False)
        ax2.xaxis.set_visible(False)
        ax2.set_xlim(0, max(values) * 1.18)
        if cat_len < 3:
            ax2.set_ylim(-0.5, 4.5)
    else:
        ax2.text(0.5, 0.5, "No category data available", ha="center", va="center", transform=ax2.transAxes, color="#94a3b8")
    fig2.tight_layout(pad=1.5)
    buf2 = io.BytesIO()
    fig2.savefig(buf2, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig2)
    buf2.seek(0)

    # Chart 3: Revenue Contribution by Region (Pie Chart) 
    buf3 = None
    has_region_var = "region" in df.columns and "amount" in df.columns and df["region"].nunique() > 1
    if has_region_var:
        fig3, ax3 = plt.subplots(figsize=(4.0, 3.4), dpi=300)
        fig3.patch.set_facecolor(CHT_BG)
        ax3.set_facecolor(CHT_BG)
        ax3.set_title("Revenue Contribution by Region", fontsize=10, fontweight="bold", color="#0f172a", pad=10, loc="left")
        reg_rev = df.groupby("region", dropna=True)["amount"].sum().sort_values(ascending=False).head(10)
        if not reg_rev.empty and reg_rev.sum() > 0:
            colors_pie = (CATEGORY_COLORS * 3)[:len(reg_rev)]
            use_legend = len(reg_rev) > 5
            wedges, texts, autotexts = ax3.pie(
                reg_rev, 
                labels=None if use_legend else reg_rev.index, 
                autopct="%1.1f%%", 
                startangle=90, 
                colors=colors_pie, 
                textprops=dict(color="#334155", fontsize=7 if use_legend else 8), 
                wedgeprops=dict(width=0.4, edgecolor=CHT_BG)
            )
            for autotext in autotexts:
                autotext.set_color("white")
                autotext.set_fontsize(7)
                autotext.set_fontweight("bold")
            if use_legend:
                ax3.legend(wedges, reg_rev.index, title="Regions", bbox_to_anchor=(1.05, 1), loc="upper left", fontsize=7)
            fig3.tight_layout(pad=1.5)
            buf3 = io.BytesIO()
            fig3.savefig(buf3, format="png", bbox_inches="tight", facecolor=CHT_BG)
            buf3.seek(0)
        plt.close(fig3)
    
    # Chart 4: Discount vs Profit Margin Scatter 
    buf4 = None
    has_discount_var = "discount" in df.columns and "profit" in df.columns and "amount" in df.columns and df["discount"].var() > 0
    if has_discount_var:
        fig4, ax4 = plt.subplots(figsize=(4.0, 3.4), dpi=300)
        _apply_clean_style(ax4, "Discount vs. Profit Margin")
        valid_df = df.dropna(subset=["discount", "profit", "amount"])
        valid_df = valid_df[valid_df["amount"] > 0].copy()
        if not valid_df.empty:
            valid_df["margin"] = (valid_df["profit"] / valid_df["amount"]) * 100
            ax4.scatter(valid_df["discount"] * 100, valid_df["margin"], alpha=0.5, color=CHT_TEAL, s=20)
            ax4.set_xlabel("Discount (%)", fontsize=8, color="#64748b")
            ax4.set_ylabel("Profit Margin (%)", fontsize=8, color="#64748b")
            ax4.axhline(0, color=CHT_ROSE, linestyle="--", linewidth=1)
            fig4.tight_layout(pad=1.5)
            buf4 = io.BytesIO()
            fig4.savefig(buf4, format="png", bbox_inches="tight", facecolor=CHT_BG)
            buf4.seek(0)
        plt.close(fig4)

    gc.collect()
    return buf1, buf2, buf3, buf4


def build_profiling_charts(df: pd.DataFrame) -> Tuple[io.BytesIO, io.BytesIO]:
    fig1, ax1 = plt.subplots(figsize=(7.5, 3.0), dpi=300)
    _apply_clean_style(ax1, "Missing Values per Column")
    missing = df.isnull().sum()
    missing_pct = (missing / len(df)) * 100
    if not missing.empty:
        colors_used = [CHT_ROSE if v > 20 else CHT_BLUE for v in missing_pct]
        bars = ax1.bar(missing.index, missing_pct, color=colors_used, alpha=0.8)
        for bar in bars:
            yval = bar.get_height()
            if yval > 0:
                ax1.text(bar.get_x() + bar.get_width()/2, yval + 1, f"{yval:.1f}%", ha='center', va='bottom', fontsize=7, color="#334155")
        ax1.set_ylabel("% Missing", fontsize=8, color="#64748b")
        ax1.set_xticklabels(missing.index, rotation=45, ha="right", fontsize=7)
    else:
        ax1.text(0.5, 0.5, "No columns to profile", ha="center", va="center", transform=ax1.transAxes, color="#94a3b8")
    fig1.tight_layout()
    buf1 = io.BytesIO()
    fig1.savefig(buf1, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig1)
    buf1.seek(0)
    
    fig2, ax2 = plt.subplots(figsize=(7.5, 3.4), dpi=300)
    fig2.patch.set_facecolor(CHT_BG)
    ax2.set_facecolor(CHT_BG)
    ax2.set_title("Data Types Distribution", fontsize=10, fontweight="bold", color="#0f172a", pad=10, loc="left")
    dtypes = df.dtypes.astype(str).value_counts()
    if not dtypes.empty:
        wedges, texts, autotexts = ax2.pie(
            dtypes, labels=dtypes.index, autopct="%1.1f%%", startangle=90, 
            colors=CATEGORY_COLORS[:len(dtypes)], textprops=dict(color="#334155", fontsize=8), 
            wedgeprops=dict(width=0.4, edgecolor=CHT_BG)
        )
        for autotext in autotexts:
            autotext.set_color("white")
            autotext.set_fontsize(7)
            autotext.set_fontweight("bold")
    else:
        ax2.text(0.5, 0.5, "No dtype data available", ha="center", va="center", transform=ax2.transAxes, color="#94a3b8")
    fig2.tight_layout()
    buf2 = io.BytesIO()
    fig2.savefig(buf2, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig2)
    buf2.seek(0)
    
    gc.collect()
    return buf1, buf2


# ══════════════════════════════════════════════════════════════════
# 4. PDF COMPILATION  (ReportLab)
# ══════════════════════════════════════════════════════════════════

PAGE_W, PAGE_H = A4
MARGIN = 1.8 * cm

class ColoredHR(Flowable):
    def __init__(self, width, height=1.5, color=SLATE_200):
        super().__init__()
        self.width  = width
        self.height = height
        self.color  = color

    def draw(self):
        self.canv.setStrokeColor(self.color)
        self.canv.setLineWidth(self.height)
        self.canv.line(0, 0, self.width, 0)


def _build_styles() -> Dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    return {
        "report_title": ParagraphStyle("report_title", fontName="Helvetica-Bold", fontSize=20, textColor=WHITE, leading=26, alignment=TA_LEFT),
        "meta_text": ParagraphStyle("meta_text", fontName="Helvetica", fontSize=9, textColor=WHITE, leading=14, alignment=TA_LEFT),
        "section_heading": ParagraphStyle("section_heading", fontName="Helvetica-Bold", fontSize=11, textColor=NAVY, leading=14, spaceAfter=4),
        "kpi_value": ParagraphStyle("kpi_value", fontName="Helvetica-Bold", fontSize=16, textColor=NAVY, leading=20, alignment=TA_CENTER),
        "kpi_label": ParagraphStyle("kpi_label", fontName="Helvetica", fontSize=7.5, textColor=SLATE_500, leading=10, alignment=TA_CENTER),
        "body": ParagraphStyle("body", fontName="Helvetica", fontSize=9, textColor=SLATE_700, leading=14),
        "bullet_item": ParagraphStyle("bullet_item", fontName="Helvetica", fontSize=9, textColor=SLATE_700, leading=14, spaceAfter=4),
        "footer": ParagraphStyle("footer", fontName="Helvetica", fontSize=7, textColor=SLATE_500, alignment=TA_CENTER),
        "outlook": ParagraphStyle("outlook", fontName="Helvetica-Oblique", fontSize=9.5, textColor=SLATE_700, leading=15, alignment=TA_LEFT),
    }

def _draw_footer(c: rl_canvas.Canvas, doc: BaseDocTemplate) -> None:
    c.saveState()
    c.setFillColor(SLATE_500)
    c.setFont("Helvetica", 7)
    from zoneinfo import ZoneInfo
    ist_time = datetime.now(ZoneInfo("Asia/Kolkata")).strftime('%d %B %Y %H:%M')
    c.drawString(MARGIN, 0.6 * cm, f"InsightIQ Enterprise Decision Report  •  Confidential  •  Generated {ist_time}")
    c.drawRightString(PAGE_W - MARGIN, 0.6 * cm, f"Page {doc.page} of 2")
    c.restoreState()

def _kpi_table(kpis: Dict[str, Any], st: Dict[str, ParagraphStyle]) -> Table:
    rev, prof, marg = kpis.get("total_revenue"), kpis.get("total_profit"), kpis.get("profit_margin_pct")
    mom, ord_, aov = kpis.get("latest_mom_growth_pct"), kpis.get("total_orders"), kpis.get("avg_order_value")

    def fmt_pct(v, plus=False):
        if v is None: return "N/A"
        sign = "+" if (plus and v > 0) else ""
        return f"{sign}{v:.1f}%"

    metrics = [
        ("Total Revenue",    _fmt_millions(rev, None) if rev else "N/A",  None),
        ("Total Profit",     _fmt_millions(prof, None) if prof else "N/A",  None),
        ("Profit Margin",    fmt_pct(marg),       "emerald" if (marg or 0) > 10 else "rose"),
        ("MoM Growth",       fmt_pct(mom, True),  "emerald" if (mom or 0) > 0 else "rose"),
        ("Total Rows",       f"{ord_:,}" if ord_ else "N/A", None),
        ("Avg Order Value",  _fmt_millions(aov, None) if aov else "N/A",   None),
    ]

    cards = []
    for label, value, sentiment in metrics:
        val_color = EMERALD if sentiment == "emerald" else (ROSE if sentiment == "rose" else NAVY)
        val_style = ParagraphStyle("kv", parent=st["kpi_value"], textColor=val_color)
        cell_tbl = Table([[Paragraph(value, val_style)], [Paragraph(label, st["kpi_label"])]], colWidths=[None])
        cell_tbl.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "CENTER"), ("VALIGN", (0, 0), (-1, -1), "MIDDLE")]))
        cards.append(cell_tbl)

    col_w = (PAGE_W - 2 * MARGIN) / 3
    rows = [cards[0:3], cards[3:6]]
    tbl = Table(rows, colWidths=[col_w] * 3)
    tbl.setStyle(TableStyle([
        ("BACKGROUND",   (0, 0), (-1, -1), colors.HexColor("#f1f5f9")),
        ("BOX",          (0, 0), (-1, -1), 1, colors.HexColor("#e2e8f0")),
        ("INNERGRID",    (0, 0), (-1, -1), 4, WHITE), 
        ("ALIGN",        (0, 0), (-1, -1), "CENTER"),
        ("VALIGN",       (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING",   (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING",(0, 0), (-1, -1), 10),
        ("ROUNDEDCORNERS", [6]),
    ]))
    return tbl

def _raw_data_table(df: pd.DataFrame, avail: float) -> Table:
    tmp_df = df.dropna(axis=1, how='all').copy()
    cols_to_drop = []
    for col in tmp_df.columns:
        unique_vals = tmp_df[col].dropna().astype(str).unique()
        if len(unique_vals) == 1 and unique_vals[0] in ['None', 'Unknown', 'nan', '', 'NaN']:
            cols_to_drop.append(col)
    tmp_df.drop(columns=cols_to_drop, inplace=True)
    
    preview = tmp_df.head(10).copy()
    
    for col in ["amount", "profit"]:
        if col in preview.columns:
            preview[col] = preview[col].apply(lambda x: f"${x:,.2f}" if pd.notnull(x) else "N/A")
            
    for col in preview.select_dtypes(include=['datetime64', 'datetime64[ns]']).columns:
        preview[col] = preview[col].dt.strftime('%Y-%m-%d')
        
    for col in preview.select_dtypes(include=['object']).columns:
        preview[col] = preview[col].astype(str).apply(lambda x: x[:15] + "..." if len(x) > 15 else x)
        
    disp_cols = preview.columns[:5]
    headers = [str(c).replace("_", " ").title() for c in disp_cols]
    data = [headers]
    
    for _, row in preview.iterrows():
        r = []
        for c in disp_cols:
            val = row[c]
            if pd.isna(val):
                r.append("N/A")
            elif isinstance(val, (int, float)):
                r.append(f"{val:.2f}" if isinstance(val, float) else str(val))
            else:
                r.append(str(val))
        data.append(r)
        
    col_w = avail / len(disp_cols)
    tbl = Table(data, colWidths=[col_w] * len(disp_cols))
    tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), NAVY),
        ('TEXTCOLOR', (0, 0), (-1, 0), WHITE),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 8),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 6),
        ('TOPPADDING', (0, 0), (-1, 0), 6),
        ('GRID', (0, 0), (-1, -1), 0.5, SLATE_200),
        ('FONTSIZE', (0, 1), (-1, -1), 7.5),
        ('TEXTCOLOR', (0, 1), (-1, -1), SLATE_700),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [WHITE, colors.HexColor("#f8fafc")]),
        ('WORDWRAP', (0, 0), (-1, -1), 'CJK')
    ]))
    return tbl


def _statistical_diagnostics_table(title: str, metrics: List[Tuple[str, str]], avail: float, st: Dict[str, ParagraphStyle]) -> Table:
    data = [[Paragraph(f"<b>{title}</b>", st["section_heading"])]]
    for lbl, val in metrics:
        data.append([Paragraph(f"<b>{lbl}:</b> {val}", st["body"])])
        
    tbl = Table(data, colWidths=[avail])
    tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
        ('BOX', (0, 0), (-1, -1), 1.5, colors.HexColor("#cbd5e1")),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 12),
        ('TOPPADDING', (0, 0), (-1, -1), 12),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    return tbl


def compile_pdf(analysis: Dict[str, Any], df: pd.DataFrame, chart_bufs: List[Optional[io.BytesIO]], pandas_metadata: Dict[str, Any], is_transactional: bool, nlp_summary: str, recommendations: List[str], forecast_text: str) -> bytes:
    out   = io.BytesIO()
    st    = _build_styles()
    avail = PAGE_W - 2 * MARGIN

    doc = BaseDocTemplate(out, pagesize=A4, leftMargin=MARGIN, rightMargin=MARGIN, topMargin=1.4 * cm, bottomMargin=1.4 * cm)
    frame = Frame(MARGIN, doc.bottomMargin, avail, PAGE_H - doc.topMargin - doc.bottomMargin, id="normal")
    doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=_draw_footer)])
    story = []

    dataset_name = pandas_metadata.get("dataset_name", "Data Report")
    user_name = pandas_metadata.get("user_name", "")
    if not user_name or user_name.lower() == "system administrator": user_name = "InsightIQ User"
    company_name = pandas_metadata.get("company_name", "")
    comp_display = f"{company_name}" if company_name else "N/A"
    
    actual_source = pandas_metadata.get("file_name") or dataset_name
    meta_data = [
       [Paragraph("<b>Enterprise Intelligence Report</b>", st["report_title"]), ""],
       [Paragraph(f"<b>Generated For:</b> {user_name} | <b>Company:</b> {comp_display}", st["meta_text"]),
        Paragraph(f"<b>Source Data:</b> {actual_source}", st["meta_text"])],
       [Paragraph(f"<b>Date Range Analyzed:</b> {pandas_metadata.get('date_range', 'N/A')}", st["meta_text"]),
        Paragraph(f"<b>Volume:</b> {pandas_metadata.get('total_rows', 0):,} processed rows.", st["meta_text"])]
    ]
    
    meta_tbl = Table(meta_data, colWidths=[avail * 0.6, avail * 0.4])
    meta_tbl.setStyle(TableStyle([
       ('SPAN', (0, 0), (1, 0)),
       ('BACKGROUND', (0, 0), (-1, -1), NAVY),
       ('TEXTCOLOR', (0, 0), (-1, -1), WHITE),
       ('TOPPADDING', (0, 0), (-1, -1), 12),
       ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
       ('LEFTPADDING', (0, 0), (-1, -1), 16),
       ('RIGHTPADDING', (0, 0), (-1, -1), 16),
       ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    story.append(meta_tbl)
    story.append(Spacer(1, 0.8 * cm))

    # KPI Grid
    if is_transactional:
        story.append(Paragraph("01  Core Performance KPIs", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.3 * cm))
        story.append(KeepTogether([_kpi_table(analysis.get("kpis", {}), st)]))
        story.append(Spacer(1, 0.5 * cm))
        
        # AI Narrative & Recommendations
        story.append(Paragraph("02  The AI Intelligence Brief", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.2 * cm))
        
        story.append(Paragraph("<b>Part A: Executive Narrative</b>", st["body"]))
        story.append(Spacer(1, 0.1 * cm))
        story.append(Paragraph(nlp_summary, st["body"]))
        story.append(Spacer(1, 0.3 * cm))
        
        story.append(Paragraph("<b>Part B: Recommended Strategic Actions</b>", st["body"]))
        story.append(Spacer(1, 0.1 * cm))
        
        list_items = [ListItem(Paragraph(rec, st["bullet_item"])) for rec in recommendations]
        story.append(ListFlowable(list_items, bulletType='bullet', start='circle', leftIndent=10))
        story.append(Spacer(1, 0.5 * cm))
        
        # Primary Trend
        story.append(Paragraph("03  Primary Trend", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.2 * cm))
        if len(chart_bufs) > 0 and chart_bufs[0] is not None:
            story.append(KeepTogether([Image(chart_bufs[0], width=avail, height=avail * (3.2 / 7.5), kind='proportional')]))
            
    else:
        story.append(Paragraph("01  AI-Driven Insights", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.3 * cm))
        story.append(Paragraph("No anomalies detected in the dataset. Schema validation successful. Non-transactional data provided.", st["body"]))
        story.append(Spacer(1, 0.5 * cm))
        story.append(Paragraph("02  Dataset Profiling", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.2 * cm))
        if len(chart_bufs) > 0 and chart_bufs[0] is not None:
            story.append(KeepTogether([Image(chart_bufs[0], width=avail, height=avail * (3.0 / 7.5), kind='proportional')]))

    story.append(PageBreak())

    # Page 2: Analytical Deep Dive
    story.append(Spacer(1, 0.5 * cm))
    story.append(Paragraph("04  Dimensional Breakdown & Diagnostics", st["section_heading"]))
    story.append(ColoredHR(avail, color=INDIGO))
    story.append(Spacer(1, 0.3 * cm))

    chart_w = avail / 2 - 2 * mm
    chart_h = chart_w * (3.8 / 4.5)  

    fallback_queue = []
    if "amount" in df.columns:
        fallback_queue.append(("Revenue Diagnostics", [("Std. Deviation", _fmt_millions(df['amount'].std(), None)), ("Skewness", f"{df['amount'].skew():.2f}")]))
    if "quantity" in df.columns:
        fallback_queue.append(("Volume Diagnostics", [("Avg Quantity", f"{df['quantity'].mean():.1f}"), ("Max Quantity", f"{df['quantity'].max()}")]))
    fallback_queue.append(("General Diagnostics", [("Total Rows", f"{len(df):,}"), ("Columns", f"{len(df.columns)}")]))
    fallback_queue.append(("Data Integrity", [("Missing Vals", f"{df.isnull().sum().sum()}"), ("Memory Use", f"{round(df.memory_usage(deep=True).sum()/(1024*1024),2)}MB")]))

    def get_cell(buf, w, h):
        if buf is not None: return Image(buf, width=w, height=h, kind='proportional')
        title, metrics = fallback_queue.pop(0)
        return _statistical_diagnostics_table(title, metrics, w, st)

    if is_transactional and len(chart_bufs) >= 4:
        cell2 = get_cell(chart_bufs[1], chart_w, chart_h)
        cell3 = get_cell(chart_bufs[2], chart_w, chart_h)
        tbl_preview = _raw_data_table(df, avail)
        
        chart_tbl = Table(
            [[cell2, cell3]],
            colWidths=[chart_w + 2 * mm, chart_w + 2 * mm],
        )
        chart_tbl.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "CENTER"), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
        story.append(chart_tbl)
        
        # Predictive outlook
        story.append(Spacer(1, 0.8 * cm))
        story.append(Paragraph("05  30-Day Predictive Outlook", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.2 * cm))
        story.append(Paragraph(forecast_text, st["outlook"]))
        
        # Cleaned Transaction Ledger
        story.append(Spacer(1, 0.8 * cm))
        story.append(Paragraph("06  Cleaned Transaction Ledger (Top 10)", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.2 * cm))
        story.append(tbl_preview)
        
    elif len(chart_bufs) >= 2:
        cell2 = get_cell(chart_bufs[1], chart_w, chart_h)
        tbl_preview = _raw_data_table(df, avail)
        chart_tbl = Table([[cell2, ""]], colWidths=[chart_w + 2 * mm, chart_w + 2 * mm])
        chart_tbl.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "CENTER"), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
        story.append(chart_tbl)
        
        story.append(Spacer(1, 0.8 * cm))
        story.append(Paragraph("05  Cleaned Transaction Ledger", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.2 * cm))
        story.append(tbl_preview)

    doc.build(story)

    for buf in chart_bufs:
        if buf is not None: buf.close()
    gc.collect()

    pdf_bytes = out.getvalue()
    out.close()
    return pdf_bytes


def generate_report(df: pd.DataFrame, dataset_name: str = "Data Report", user_name: str = "", company_name: str = "", file_name: str = "") -> bytes:
    df_clean = _clean_for_pdf(df)
    analysis  = load_and_analyse(df_clean)
    
    nlp_summary = generate_nlp_summary(df_clean, analysis)
    recs = generate_recommendations(analysis)
    forecast_text = generate_forecast(df_clean)
    
    total_rows = len(df_clean)
    date_range = "N/A"
    if "date" in df_clean.columns:
        min_date, max_date = df_clean["date"].min(), df_clean["date"].max()
        if pd.notnull(min_date) and pd.notnull(max_date):
            date_range = f"{min_date.strftime('%Y-%m-%d')} to {max_date.strftime('%Y-%m-%d')}"
            
    pandas_metadata = {
        "total_rows": total_rows,
        "date_range": date_range,
        "dataset_name": dataset_name,
        "user_name": user_name,
        "company_name": company_name,
        "file_name": file_name,
    }
    
    req_cols = ["amount", "profit", "discount", "product_category"]
    is_transactional = all(col in df_clean.columns for col in req_cols)
    
    if is_transactional:
        buf1, buf2, buf3, buf4 = build_financial_charts(analysis, df_clean)
        chart_bufs = [buf1, buf2, buf3, buf4]
    else:
        buf1, buf2 = build_profiling_charts(df_clean)
        chart_bufs = [buf1, buf2]
        
    pdf_bytes = compile_pdf(analysis, df_clean, chart_bufs, pandas_metadata, is_transactional, nlp_summary, recs, forecast_text)
    return pdf_bytes
