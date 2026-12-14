"""
report_generator.py
--------------------
Publication-grade 2-page Executive Intelligence PDF Generator for InsightIQ.
Produces a strict 2-page A4 executive brief with:
  - Page 1: Dark navy header banner, 6-card KPI row with vector trend triangles,
            side-by-side 300-DPI Matplotlib charts (Trend + Breakdown), and
            an accented Executive Narrative callout card.
  - Page 2: Intact Performance Breakdown table with status pills, AI-Detected
            Anomalies & Risk Radar cards, 30-day Predictive Outlook, and a
            Prioritized Recommendations Grid.
"""

from __future__ import annotations

import io
import gc
import math
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple
from zoneinfo import ZoneInfo

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker as mticker

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm, mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
from reportlab.platypus import (
    BaseDocTemplate, PageTemplate, Frame,
    Paragraph, Spacer, Image, Table, TableStyle,
    KeepTogether, PageBreak,
)
from reportlab.platypus.flowables import Flowable
from reportlab.pdfgen import canvas as rl_canvas

# ─── Executive Color Palette ──────────────────────────────────────────────────
NAVY         = colors.HexColor("#0F172A")
NAVY_LIGHT   = colors.HexColor("#1E293B")
INDIGO       = colors.HexColor("#4F46E5")
INDIGO_SOFT  = colors.HexColor("#EEF2FF")
EMERALD      = colors.HexColor("#10B981")
EMERALD_SOFT = colors.HexColor("#ECFDF5")
EMERALD_DARK = colors.HexColor("#047857")
ROSE         = colors.HexColor("#EF4444")
ROSE_SOFT    = colors.HexColor("#FEF2F2")
ROSE_DARK    = colors.HexColor("#B91C1C")
AMBER        = colors.HexColor("#F59E0B")
AMBER_SOFT   = colors.HexColor("#FFFBEB")
AMBER_DARK   = colors.HexColor("#B45309")
SLATE_900    = colors.HexColor("#0F172A")
SLATE_700    = colors.HexColor("#334155")
SLATE_500    = colors.HexColor("#64748B")
SLATE_400    = colors.HexColor("#94A3B8")
SLATE_200    = colors.HexColor("#E2E8F0")
SLATE_50     = colors.HexColor("#F8FAFC")
WHITE        = colors.white

# ─── Chart Palette ────────────────────────────────────────────────────────────
CHT_INDIGO = "#4F46E5"
CHT_EMERALD = "#10B981"
CHT_AMBER  = "#F59E0B"
CHT_ROSE   = "#EF4444"
CHT_CYAN   = "#06B6D4"
CHT_VIOLET = "#8B5CF6"
CHT_BG     = "#F8FAFC"
CHT_GRID   = "#E2E8F0"

CATEGORY_COLORS = [CHT_INDIGO, CHT_EMERALD, CHT_CYAN, CHT_AMBER, CHT_VIOLET, CHT_ROSE]

PAGE_W, PAGE_H = A4
MARGIN = 1.35 * cm


# ══════════════════════════════════════════════════════════════════════════════
# 1. HELPERS & DATA ANALYSIS
# ══════════════════════════════════════════════════════════════════════════════

def _safe(v: Any, decimals: int = 2) -> Optional[float]:
    try:
        f = float(v)
        if math.isnan(f) or math.isinf(f):
            return None
        return round(f, decimals)
    except (TypeError, ValueError):
        return None


def _fmt_currency(x: Optional[float]) -> str:
    if x is None:
        return "N/A"
    sign = "-" if x < 0 else ""
    ax = abs(x)
    if ax >= 1_000_000:
        return f"{sign}${ax / 1_000_000:.2f}M"
    if ax >= 1_000:
        return f"{sign}${ax / 1_000:.1f}K"
    return f"{sign}${ax:,.0f}"


def _fmt_chart_currency(x: float, _) -> str:
    if abs(x) >= 1_000_000:
        return f"${x / 1_000_000:.1f}M"
    if abs(x) >= 1_000:
        return f"${x / 1_000:.0f}K"
    return f"${x:.0f}"


def _escape_xml(text: Any) -> str:
    s = str(text or "")
    return (
        s.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def _clean_for_pdf(df: pd.DataFrame) -> pd.DataFrame:
    clean_df = df.copy()
    drop_cols = [
        c for c in clean_df.columns
        if any(sub in c.lower() for sub in ["uuid", "datasetid"]) or c.lower() == "id"
    ]
    return clean_df.drop(columns=drop_cols, errors="ignore")


def load_and_analyse(df: pd.DataFrame) -> Dict[str, Any]:
    result: Dict[str, Any] = {
        "kpis": {},
        "monthly_trend": [],
        "category_revenue": [],
        "regional_breakdown": [],
        "performance_rows": [],
        "anomalies": [],
        "discount_corr": None,
    }

    has_amount = "amount" in df.columns
    has_profit = "profit" in df.columns
    has_date = "date" in df.columns
    has_cat = "product_category" in df.columns
    has_region = "region" in df.columns

    for col in ["amount", "profit", "quantity", "discount"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")

    if has_date:
        df["date"] = pd.to_datetime(df["date"], errors="coerce")

    total_revenue = _safe(df["amount"].sum()) if has_amount else None
    total_profit = _safe(df["profit"].sum()) if has_profit else None
    total_orders = len(df)
    avg_order_value = _safe(df["amount"].mean()) if has_amount else None
    profit_margin_pct = (
        _safe((total_profit / total_revenue) * 100)
        if total_revenue and total_profit is not None and total_revenue > 0
        else None
    )

    kpis: Dict[str, Any] = {
        "total_revenue": total_revenue,
        "total_profit": total_profit,
        "profit_margin_pct": profit_margin_pct,
        "total_orders": total_orders,
        "avg_order_value": avg_order_value,
        "avg_mom_growth_pct": None,
        "latest_mom_growth_pct": None,
        "profit_mom_pct": None,
        "orders_mom_pct": None,
        "avg_yoy_growth_pct": None,
    }

    if has_date and has_amount:
        tmp = df.dropna(subset=["date"]).copy()
        tmp["ym"] = tmp["date"].dt.to_period("M")
        agg_spec: Dict[str, Tuple[str, str]] = {
            "revenue": ("amount", "sum"),
            "orders": ("amount", "count"),
        }
        if has_profit:
            agg_spec["profit"] = ("profit", "sum")

        monthly = tmp.groupby("ym").agg(**agg_spec).reset_index().sort_values("ym")
        monthly["ym_str"] = monthly["ym"].astype(str)
        monthly["mom_growth_pct"] = (monthly["revenue"].pct_change() * 100).round(2)

        result["monthly_trend"] = [
            {
                "period": row["ym_str"],
                "revenue": _safe(row["revenue"]),
                "profit": _safe(row["profit"]) if has_profit else None,
                "orders": int(row["orders"]),
                "mom_growth_pct": _safe(row.get("mom_growth_pct")),
            }
            for _, row in monthly.iterrows()
        ]

        valid_mom = monthly["mom_growth_pct"].dropna()
        if not valid_mom.empty:
            kpis["avg_mom_growth_pct"] = _safe(valid_mom.mean())

        if len(monthly) >= 2:
            prev_r, curr_r = float(monthly["revenue"].iloc[-2]), float(monthly["revenue"].iloc[-1])
            if prev_r > 0:
                kpis["latest_mom_growth_pct"] = _safe(((curr_r - prev_r) / prev_r) * 100)
            if has_profit:
                prev_p, curr_p = float(monthly["profit"].iloc[-2]), float(monthly["profit"].iloc[-1])
                if abs(prev_p) > 0:
                    kpis["profit_mom_pct"] = _safe(((curr_p - prev_p) / abs(prev_p)) * 100)
            prev_o, curr_o = float(monthly["orders"].iloc[-2]), float(monthly["orders"].iloc[-1])
            if prev_o > 0:
                kpis["orders_mom_pct"] = _safe(((curr_o - prev_o) / prev_o) * 100)

        tmp["yr"] = tmp["date"].dt.year
        yearly = tmp.groupby("yr")["amount"].sum().reset_index().sort_values("yr")
        yearly["yoy_pct"] = yearly["amount"].pct_change() * 100
        valid_yoy = yearly["yoy_pct"].dropna()
        if not valid_yoy.empty:
            kpis["avg_yoy_growth_pct"] = _safe(valid_yoy.mean())

        # Anomaly detection on monthly revenue (z-score or sharp swings)
        if len(monthly) >= 4:
            mean_r = monthly["revenue"].mean()
            std_r = monthly["revenue"].std() or 1.0
            for _, row in monthly.iterrows():
                z = (row["revenue"] - mean_r) / std_r
                if abs(z) >= 1.35:
                    kind = "Revenue Spike" if z > 0 else "Revenue Dip"
                    result["anomalies"].append({
                        "type": kind,
                        "severity": "positive" if z > 0 else "risk",
                        "title": f"{kind} in {row['ym_str']}",
                        "detail": (
                            f"Monthly revenue reached {_fmt_currency(row['revenue'])} "
                            f"({z:+.1f} std. devs vs. period average of {_fmt_currency(mean_r)})."
                        ),
                    })

    result["kpis"] = kpis

    # Category breakdown
    if has_cat and has_amount:
        agg_cat: Dict[str, Tuple[str, str]] = {
            "revenue": ("amount", "sum"),
            "orders": ("amount", "count"),
        }
        if has_profit:
            agg_cat["profit"] = ("profit", "sum")
        cat_grp = (
            df.groupby("product_category", dropna=True)
            .agg(**agg_cat)
            .reset_index()
            .sort_values("revenue", ascending=False)
        )
        result["category_revenue"] = [
            {
                "category": str(row["product_category"]),
                "revenue": _safe(row["revenue"]) or 0.0,
                "profit": _safe(row["profit"]) if has_profit else None,
                "orders": int(row["orders"]),
            }
            for _, row in cat_grp.head(6).iterrows()
        ]

    # Regional breakdown
    if has_region and has_amount:
        agg_reg: Dict[str, Tuple[str, str]] = {
            "revenue": ("amount", "sum"),
            "orders": ("amount", "count"),
        }
        if has_profit:
            agg_reg["profit"] = ("profit", "sum")
        reg_grp = (
            df.groupby("region", dropna=True)
            .agg(**agg_reg)
            .reset_index()
            .sort_values("revenue", ascending=False)
        )
        result["regional_breakdown"] = [
            {
                "region": str(row["region"]),
                "revenue": _safe(row["revenue"]) or 0.0,
                "profit": _safe(row["profit"]) if has_profit else None,
                "orders": int(row["orders"]),
                "share_pct": _safe((row["revenue"] / total_revenue) * 100) if total_revenue else 0.0,
            }
            for _, row in reg_grp.head(6).iterrows()
        ]

    # Structured performance table rows (Category x Region or Top Categories/Regions)
    perf_rows: List[Dict[str, Any]] = []
    if has_cat and has_region and has_amount:
        agg_p: Dict[str, Tuple[str, str]] = {
            "revenue": ("amount", "sum"),
            "orders": ("amount", "count"),
        }
        if has_profit:
            agg_p["profit"] = ("profit", "sum")
        grouped = (
            df.groupby(["region", "product_category"], dropna=True)
            .agg(**agg_p)
            .reset_index()
            .sort_values("revenue", ascending=False)
            .head(8)
        )
        for _, r in grouped.iterrows():
            rev_v = float(r["revenue"] or 0)
            prof_v = float(r["profit"]) if has_profit and pd.notnull(r["profit"]) else None
            marg_v = (prof_v / rev_v * 100) if (prof_v is not None and rev_v > 0) else None
            share_v = (rev_v / total_revenue * 100) if total_revenue else 0.0
            status = (
                "Strong" if (marg_v is None or marg_v >= 18)
                else ("Watch" if marg_v >= 8 else "Risk")
            )
            perf_rows.append({
                "segment": f"{r['region']} · {r['product_category']}",
                "orders": int(r["orders"]),
                "revenue": rev_v,
                "profit": prof_v,
                "margin": marg_v,
                "share": share_v,
                "status": status,
            })
    elif has_cat and has_amount:
        for c in result["category_revenue"][:8]:
            rev_v = c["revenue"]
            prof_v = c["profit"]
            marg_v = (prof_v / rev_v * 100) if (prof_v is not None and rev_v > 0) else None
            share_v = (rev_v / total_revenue * 100) if total_revenue else 0.0
            status = "Strong" if (marg_v is None or marg_v >= 18) else ("Watch" if marg_v >= 8 else "Risk")
            perf_rows.append({
                "segment": c["category"],
                "orders": c["orders"],
                "revenue": rev_v,
                "profit": prof_v,
                "margin": marg_v,
                "share": share_v,
                "status": status,
            })
    result["performance_rows"] = perf_rows

    # Discount margin risk detection
    if "discount" in df.columns and has_profit and has_amount:
        valid = df.dropna(subset=["discount", "profit", "amount"])
        if len(valid) >= 5 and valid["discount"].var() > 0:
            corr = _safe(valid["discount"].corr(valid["profit"]))
            result["discount_corr"] = corr
            high_disc = valid[valid["discount"] >= 0.25]
            if not high_disc.empty:
                hd_rev = float(high_disc["amount"].sum())
                hd_prof = float(high_disc["profit"].sum())
                hd_marg = (hd_prof / hd_rev * 100) if hd_rev > 0 else 0.0
                if hd_marg < 8 or (corr is not None and corr < -0.25):
                    result["anomalies"].append({
                        "type": "Margin Leak",
                        "severity": "risk",
                        "title": f"High-Discount Margin Erosion ({len(high_disc)} orders)",
                        "detail": (
                            f"Orders with >=25% discount generated {_fmt_currency(hd_rev)} revenue "
                            f"at only {hd_marg:.1f}% margin (discount-profit r={corr if corr is not None else 0:.2f})."
                        ),
                    })

    # Fallback anomaly if none triggered so Risk Radar always stays informative
    if not result["anomalies"]:
        if result["regional_breakdown"]:
            top_r = result["regional_breakdown"][0]
            result["anomalies"].append({
                "type": "Concentration Check",
                "severity": "watch" if (top_r.get("share_pct") or 0) > 35 else "positive",
                "title": f"Top Region Concentration: {top_r['region']}",
                "detail": (
                    f"{top_r['region']} contributes {top_r['share_pct']:.1f}% of total revenue "
                    f"({_fmt_currency(top_r['revenue'])}) across {top_r['orders']:,} transactions."
                ),
            })
        if profit_margin_pct is not None:
            result["anomalies"].append({
                "type": "Margin Baseline",
                "severity": "positive" if profit_margin_pct >= 15 else "watch",
                "title": f"Portfolio Margin at {profit_margin_pct:.1f}%",
                "detail": (
                    f"Net profit totaled {_fmt_currency(total_profit)} on {_fmt_currency(total_revenue)} revenue "
                    f"with an average order value of {_fmt_currency(avg_order_value)}."
                ),
            })

    return result


def generate_narrative_bullets(analysis: Dict[str, Any]) -> List[str]:
    kpis = analysis["kpis"]
    rev = kpis.get("total_revenue")
    prof = kpis.get("total_profit")
    marg = kpis.get("profit_margin_pct")
    avg_mom = kpis.get("avg_mom_growth_pct")
    latest_mom = kpis.get("latest_mom_growth_pct")
    cats = analysis.get("category_revenue", [])
    regs = analysis.get("regional_breakdown", [])

    bullets: List[str] = []
    if rev is not None:
        top_cat = cats[0]["category"] if cats else "core product lines"
        top_reg = regs[0]["region"] if regs else "primary markets"
        bullets.append(
            f"<b>Scale &amp; Top Drivers:</b> Portfolio revenue reached <b>{_fmt_currency(rev)}</b> "
            f"across {kpis.get('total_orders', 0):,} orders (AOV {_fmt_currency(kpis.get('avg_order_value'))}), "
            f"led by <b>{_escape_xml(top_cat)}</b> and the <b>{_escape_xml(top_reg)}</b> region."
        )
    if avg_mom is not None:
        direction = "expanded" if avg_mom >= 0 else "contracted"
        latest_txt = (
            f" Latest month shifted <b>{latest_mom:+.1f}%</b>."
            if latest_mom is not None else ""
        )
        bullets.append(
            f"<b>Growth Trajectory:</b> Monthly revenue {direction} at an average MoM pace of "
            f"<b>{avg_mom:+.1f}%</b>.{latest_txt}"
        )
    if marg is not None and prof is not None:
        health = "healthy operational leverage" if marg >= 15 else "margin compression requiring pricing review"
        bullets.append(
            f"<b>Profitability Baseline:</b> Net profit stands at <b>{_fmt_currency(prof)}</b> "
            f"(<b>{marg:.1f}%</b> blended margin), indicating {health}."
        )
    if not bullets:
        bullets.append("Dataset processed successfully. Upload transactional revenue and profit columns for full narrative telemetry.")
    return bullets


def generate_recommendations(analysis: Dict[str, Any]) -> List[Dict[str, str]]:
    kpis = analysis["kpis"]
    marg = kpis.get("profit_margin_pct")
    regs = analysis.get("regional_breakdown", [])
    cats = analysis.get("category_revenue", [])
    disc_corr = analysis.get("discount_corr")
    recs: List[Dict[str, str]] = []

    if disc_corr is not None and disc_corr < -0.2:
        recs.append({
            "badge": "High Impact",
            "tone": "rose",
            "title": "Enforce Discount Guardrails",
            "detail": (
                f"Cap promotional discounts at 20% on low-margin SKUs (discount-profit r={disc_corr:.2f}) "
                f"to stop margin leakage."
            ),
        })
    else:
        recs.append({
            "badge": "Quick Win",
            "tone": "emerald",
            "title": "Optimize Bundle Pricing",
            "detail": "Introduce tiered volume bundles on top-selling items to lift AOV without eroding unit margin.",
        })

    if len(regs) >= 2:
        top_r, low_r = regs[0], regs[-1]
        recs.append({
            "badge": "High Impact",
            "tone": "indigo",
            "title": f"Rebalance {low_r['region']} Coverage",
            "detail": (
                f"{top_r['region']} drives {top_r['share_pct']:.1f}% of revenue vs. {low_r['share_pct']:.1f}% "
                f"in {low_r['region']}. Replicate {top_r['region']} playbooks in underpenetrated territories."
            ),
        })

    if cats:
        top_c = cats[0]
        recs.append({
            "badge": "Strategic",
            "tone": "indigo",
            "title": f"Scale {top_c['category']} Capacity",
            "detail": (
                f"{top_c['category']} leads with {_fmt_currency(top_c['revenue'])}. Prioritize inventory "
                f"and demand generation ahead of peak seasonal months."
            ),
        })

    if marg is not None and marg < 15:
        recs.append({
            "badge": "Margin Fix",
            "tone": "amber",
            "title": "Audit Cost & Freight Ratios",
            "detail": f"Blended margin ({marg:.1f}%) is below the 15% benchmark; renegotiate supplier and shipping rates.",
        })
    else:
        recs.append({
            "badge": "Quick Win",
            "tone": "emerald",
            "title": "Target Repeat Cohort Expansion",
            "detail": "Launch automated 30-day retention outreach for one-time buyers to boost customer lifetime value.",
        })

    return recs[:4]


def generate_forecast_summary(df: pd.DataFrame) -> str:
    if "date" not in df.columns or "amount" not in df.columns:
        return "Time-series columns unavailable for 30-day statistical projection."
    tmp = df.dropna(subset=["date", "amount"]).copy()
    if tmp.empty:
        return "Insufficient dated transactions to project 30-day velocity."

    monthly = tmp.groupby(tmp["date"].dt.to_period("M"))["amount"].sum().reset_index()
    if len(monthly) >= 3:
        xs = np.arange(len(monthly))
        ys = monthly["amount"].values.astype(float)
        slope, intercept = np.polyfit(xs, ys, 1)
        next_m = max(0.0, slope * len(monthly) + intercept)
        direction = "upward momentum" if slope >= 0 else "softening demand"
        return (
            f"OLS trajectory across {len(monthly)} months indicates <b>{direction}</b>, "
            f"projecting next-month run-rate near <b>{_fmt_currency(next_m)}</b> "
            f"(~{_fmt_currency(next_m / 30)}/day) assuming steady conversion and discount mix."
        )

    daily = tmp.groupby(tmp["date"].dt.date)["amount"].sum().reset_index()
    avg_d = float(daily["amount"].mean()) if not daily.empty else 0.0
    return f"Baseline run-rate averages <b>{_fmt_currency(avg_d)}/day</b> across {len(daily)} active days."


# ══════════════════════════════════════════════════════════════════════════════
# 2. HIGH-DPI MATPLOTLIB CHARTS (300 DPI)
# ══════════════════════════════════════════════════════════════════════════════

def _style_ax(ax: plt.Axes, title: str) -> None:
    ax.set_facecolor(CHT_BG)
    ax.figure.patch.set_facecolor(CHT_BG)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_color(CHT_GRID)
    ax.spines["bottom"].set_color(CHT_GRID)
    ax.yaxis.grid(True, color=CHT_GRID, linewidth=0.7, linestyle="--")
    ax.xaxis.grid(False)
    ax.set_axisbelow(True)
    ax.tick_params(axis="both", labelsize=7.5, colors="#64748B")
    ax.set_title(title, fontsize=9.5, fontweight="bold", color="#0F172A", pad=9, loc="left")


def build_page1_charts(analysis: Dict[str, Any]) -> Tuple[io.BytesIO, io.BytesIO]:
    monthly = analysis.get("monthly_trend", [])
    regions = analysis.get("regional_breakdown", [])
    cats = analysis.get("category_revenue", [])

    # ── Chart 1: Revenue & Profit Trend with Peak Callout ────────────────────
    fig1, ax1 = plt.subplots(figsize=(5.6, 2.75), dpi=300)
    _style_ax(ax1, "Revenue & Profit Trajectory")

    if len(monthly) >= 2:
        periods = [m["period"] for m in monthly]
        revs = [m["revenue"] or 0.0 for m in monthly]
        profs = [m["profit"] for m in monthly]
        xs = np.arange(len(periods))

        ax1.fill_between(xs, revs, alpha=0.14, color=CHT_INDIGO)
        ax1.plot(xs, revs, color=CHT_INDIGO, linewidth=2.2, label="Revenue",
                 marker="o", markersize=3.5, markevery=max(1, len(xs) // 8))

        if any(p is not None for p in profs):
            clean_p = [p if p is not None else 0.0 for p in profs]
            ax1.fill_between(xs, clean_p, alpha=0.10, color=CHT_EMERALD)
            ax1.plot(xs, clean_p, color=CHT_EMERALD, linewidth=1.8, linestyle="--",
                     label="Profit", marker="s", markersize=3, markevery=max(1, len(xs) // 8))

        # Peak callout marker
        peak_idx = int(np.argmax(revs))
        peak_val = revs[peak_idx]
        ax1.scatter([peak_idx], [peak_val], color=CHT_AMBER, s=42, zorder=5, edgecolors="#0F172A", linewidths=0.8)
        ax1.annotate(
            f"Peak {_fmt_chart_currency(peak_val, None)}",
            xy=(peak_idx, peak_val),
            xytext=(0, 7),
            textcoords="offset points",
            ha="center",
            fontsize=6.8,
            fontweight="bold",
            color="#0F172A",
            bbox=dict(boxstyle="round,pad=0.2", fc="#FEF3C7", ec="#F59E0B", lw=0.6),
        )

        step = max(1, len(periods) // 6)
        ax1.set_xticks(xs[::step])
        ax1.set_xticklabels(periods[::step], rotation=28, ha="right", fontsize=7)
        ax1.yaxis.set_major_formatter(mticker.FuncFormatter(_fmt_chart_currency))
        ax1.set_ylim(top=max(revs) * 1.24 if max(revs) > 0 else 1)
        ax1.legend(
            frameon=False,
            fontsize=7.2,
            labelcolor="#334155",
            loc="lower right",
            bbox_to_anchor=(1.0, 1.02),
            ncol=2,
            borderaxespad=0,
        )
    else:
        ax1.text(0.5, 0.5, "Insufficient monthly points", ha="center", va="center",
                 transform=ax1.transAxes, color="#94A3B8", fontsize=8.5)

    fig1.tight_layout(pad=0.9)
    buf1 = io.BytesIO()
    fig1.savefig(buf1, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig1)
    buf1.seek(0)

    # ── Chart 2: Regional or Category Horizontal Bar Chart with Direct % ─────
    fig2, ax2 = plt.subplots(figsize=(4.4, 2.75), dpi=300)
    use_regions = len(regions) >= 2
    items = regions[:5] if use_regions else cats[:5]
    chart_title = "Revenue by Region" if use_regions else "Revenue by Category"
    _style_ax(ax2, chart_title)

    if items:
        labels = [item["region"] if use_regions else item["category"] for item in items]
        values = [item["revenue"] or 0.0 for item in items]
        total = sum(values) or 1.0
        bar_colors = CATEGORY_COLORS[:len(labels)]

        bars = ax2.barh(labels[::-1], values[::-1], color=bar_colors[::-1], height=0.55, edgecolor="none")
        for bar, val in zip(bars, values[::-1]):
            pct = (val / total) * 100
            ax2.text(
                val + max(values) * 0.02,
                bar.get_y() + bar.get_height() / 2,
                f"{_fmt_chart_currency(val, None)} ({pct:.0f}%)",
                va="center",
                ha="left",
                fontsize=7.0,
                fontweight="bold",
                color="#334155",
            )
        ax2.spines["bottom"].set_visible(False)
        ax2.xaxis.set_visible(False)
        ax2.yaxis.grid(False)
        ax2.set_xlim(0, max(values) * 1.38 if max(values) > 0 else 1)
    else:
        ax2.text(0.5, 0.5, "No breakdown available", ha="center", va="center",
                 transform=ax2.transAxes, color="#94A3B8", fontsize=8.5)

    fig2.tight_layout(pad=0.9)
    buf2 = io.BytesIO()
    fig2.savefig(buf2, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig2)
    buf2.seek(0)

    gc.collect()
    return buf1, buf2


# ══════════════════════════════════════════════════════════════════════════════
# 3. VECTOR FLOWABLES & REPORTLAB STYLES
# ══════════════════════════════════════════════════════════════════════════════

class ColoredHR(Flowable):
    def __init__(self, width: float, height: float = 1.2, color: colors.Color = INDIGO):
        super().__init__()
        self.width = width
        self.height = height
        self.color = color

    def draw(self):
        self.canv.setStrokeColor(self.color)
        self.canv.setLineWidth(self.height)
        self.canv.line(0, 0, self.width, 0)


class TrendBadge(Flowable):
    """Draws a crisp vector up/down triangle + percentage text (no missing Unicode glyphs)."""
    def __init__(self, pct: Optional[float], width: float = 76, height: float = 12):
        super().__init__()
        self.pct = pct
        self.width = width
        self.height = height

    def draw(self):
        c = self.canv
        c.saveState()
        if self.pct is None:
            c.setFont("Helvetica", 7)
            c.setFillColor(SLATE_400)
            c.drawCentredString(self.width / 2, 2.5, "Baseline")
            c.restoreState()
            return

        is_up = self.pct >= 0
        fg = EMERALD_DARK if is_up else ROSE_DARK
        bg = EMERALD_SOFT if is_up else ROSE_SOFT
        tri_color = EMERALD if is_up else ROSE

        pill_w = 56
        pill_x = (self.width - pill_w) / 2
        c.setFillColor(bg)
        c.roundRect(pill_x, 0.5, pill_w, 11, 4, fill=1, stroke=0)

        # Draw triangle on left side of pill
        tx = pill_x + 7
        ty = 3.5
        p = c.beginPath()
        if is_up:
            p.moveTo(tx, ty + 5)
            p.lineTo(tx - 3, ty)
            p.lineTo(tx + 3, ty)
        else:
            p.moveTo(tx, ty)
            p.lineTo(tx - 3, ty + 5)
            p.lineTo(tx + 3, ty + 5)
        p.close()
        c.setFillColor(tri_color)
        c.drawPath(p, fill=1, stroke=0)

        c.setFont("Helvetica-Bold", 7)
        c.setFillColor(fg)
        c.drawString(tx + 5.5, 3.2, f"{self.pct:+.1f}%")
        c.restoreState()


class AlertDot(Flowable):
    """Crisp vector alert circle (! or bullet) for Risk Radar cards."""
    def __init__(self, severity: str = "risk"):
        super().__init__()
        self.severity = severity
        self.width = 16
        self.height = 16

    def draw(self):
        c = self.canv
        c.saveState()
        fill = ROSE if self.severity == "risk" else (AMBER if self.severity == "watch" else EMERALD)
        c.setFillColor(fill)
        c.circle(8, 8, 7, fill=1, stroke=0)
        c.setFillColor(WHITE)
        c.setFont("Helvetica-Bold", 9.5)
        symbol = "!" if self.severity in ("risk", "watch") else "+"
        c.drawCentredString(8, 4.8, symbol)
        c.restoreState()


def _build_styles() -> Dict[str, ParagraphStyle]:
    return {
        "brand_kicker": ParagraphStyle("brand_kicker", fontName="Helvetica-Bold", fontSize=8, textColor=colors.HexColor("#A5B4FC"), leading=10),
        "report_title": ParagraphStyle("report_title", fontName="Helvetica-Bold", fontSize=18, textColor=WHITE, leading=22),
        "meta_text": ParagraphStyle("meta_text", fontName="Helvetica", fontSize=8.5, textColor=colors.HexColor("#CBD5E1"), leading=12),
        "meta_right": ParagraphStyle("meta_right", fontName="Helvetica", fontSize=8.5, textColor=colors.HexColor("#CBD5E1"), leading=12, alignment=TA_RIGHT),
        "section_heading": ParagraphStyle("section_heading", fontName="Helvetica-Bold", fontSize=10.5, textColor=NAVY, leading=13),
        "kpi_label": ParagraphStyle("kpi_label", fontName="Helvetica-Bold", fontSize=6.8, textColor=SLATE_500, leading=9, alignment=TA_CENTER),
        "kpi_value": ParagraphStyle("kpi_value", fontName="Helvetica-Bold", fontSize=13.5, textColor=NAVY, leading=16, alignment=TA_CENTER),
        "body": ParagraphStyle("body", fontName="Helvetica", fontSize=8.5, textColor=SLATE_700, leading=12.5),
        "bullet": ParagraphStyle("bullet", fontName="Helvetica", fontSize=8.3, textColor=SLATE_700, leading=12, spaceAfter=3),
        "tbl_hdr": ParagraphStyle("tbl_hdr", fontName="Helvetica-Bold", fontSize=7.8, textColor=WHITE, leading=10),
        "tbl_hdr_r": ParagraphStyle("tbl_hdr_r", fontName="Helvetica-Bold", fontSize=7.8, textColor=WHITE, leading=10, alignment=TA_RIGHT),
        "tbl_cell": ParagraphStyle("tbl_cell", fontName="Helvetica", fontSize=7.8, textColor=SLATE_700, leading=10),
        "tbl_cell_r": ParagraphStyle("tbl_cell_r", fontName="Helvetica", fontSize=7.8, textColor=SLATE_700, leading=10, alignment=TA_RIGHT),
        "card_title": ParagraphStyle("card_title", fontName="Helvetica-Bold", fontSize=8.5, textColor=NAVY, leading=11),
        "card_body": ParagraphStyle("card_body", fontName="Helvetica", fontSize=7.8, textColor=SLATE_700, leading=11),
        "badge_text": ParagraphStyle("badge_text", fontName="Helvetica-Bold", fontSize=6.8, textColor=WHITE, leading=8, alignment=TA_CENTER),
    }


def _draw_page_chrome(c: rl_canvas.Canvas, doc: BaseDocTemplate, dataset_name: str) -> None:
    c.saveState()
    # Top 3pt Indigo accent bar on both pages
    c.setFillColor(INDIGO)
    c.rect(0, PAGE_H - 3, PAGE_W, 3, fill=1, stroke=0)

    # Page 2 subtle header strip
    if doc.page >= 2:
        c.setFont("Helvetica-Bold", 7.5)
        c.setFillColor(INDIGO)
        c.drawString(MARGIN, PAGE_H - 0.85 * cm, "INSIGHTIQ  |  DEEP DIVE & ACTION PLAN")
        c.setFont("Helvetica", 7.5)
        c.setFillColor(SLATE_500)
        c.drawRightString(PAGE_W - MARGIN, PAGE_H - 0.85 * cm, dataset_name[:50])
        c.setStrokeColor(SLATE_200)
        c.setLineWidth(0.6)
        c.line(MARGIN, PAGE_H - 1.0 * cm, PAGE_W - MARGIN, PAGE_H - 1.0 * cm)

    # Consistent Footer on both pages
    c.setStrokeColor(SLATE_200)
    c.setLineWidth(0.6)
    c.line(MARGIN, 1.05 * cm, PAGE_W - MARGIN, 1.05 * cm)

    c.setFillColor(SLATE_500)
    c.setFont("Helvetica", 7.2)
    c.drawString(MARGIN, 0.65 * cm, "InsightIQ Decision Intelligence  •  Confidential")
    c.drawRightString(PAGE_W - MARGIN, 0.65 * cm, f"Page {doc.page} of 2")
    c.restoreState()


def _build_kpi_row(kpis: Dict[str, Any], avail: float, st: Dict[str, ParagraphStyle]) -> Table:
    rev = kpis.get("total_revenue")
    prof = kpis.get("total_profit")
    marg = kpis.get("profit_margin_pct")
    orders = kpis.get("total_orders")
    aov = kpis.get("avg_order_value")
    mom = kpis.get("avg_mom_growth_pct")

    cards_spec = [
        ("REVENUE", _fmt_currency(rev), kpis.get("revenue_mom_pct") if kpis.get("revenue_mom_pct") is not None else kpis.get("latest_mom_growth_pct")),
        ("PROFIT", _fmt_currency(prof), kpis.get("profit_mom_pct")),
        ("MARGIN %", f"{marg:.1f}%" if marg is not None else "N/A", None),
        ("ORDERS", f"{orders:,}" if orders is not None else "N/A", kpis.get("orders_mom_pct")),
        ("AVG ORDER", _fmt_currency(aov), None),
        ("MOM GROWTH", f"{mom:+.1f}%" if mom is not None else "N/A", kpis.get("latest_mom_growth_pct")),
    ]

    gap = 4
    card_w = (avail - gap * 5) / 6
    inner_cells = []
    for label, val, trend in cards_spec:
        val_color = NAVY
        if label == "MARGIN %" and marg is not None:
            val_color = EMERALD_DARK if marg >= 15 else (AMBER_DARK if marg >= 8 else ROSE_DARK)
        elif label == "MOM GROWTH" and mom is not None:
            val_color = EMERALD_DARK if mom >= 0 else ROSE_DARK
        val_st = ParagraphStyle("kv", parent=st["kpi_value"], textColor=val_color)

        card_tbl = Table(
            [
                [Paragraph(label, st["kpi_label"])],
                [Paragraph(val, val_st)],
                [TrendBadge(trend, width=card_w - 8, height=12)],
            ],
            colWidths=[card_w],
        )
        card_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), SLATE_50),
            ("BOX", (0, 0), (-1, -1), 0.7, SLATE_200),
            ("LINEABOVE", (0, 0), (-1, 0), 2.2, INDIGO),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("LEFTPADDING", (0, 0), (-1, -1), 3),
            ("RIGHTPADDING", (0, 0), (-1, -1), 3),
            ("ROUNDEDCORNERS", [5]),
        ]))
        inner_cells.append(card_tbl)

    # Interleave spacer columns so cards have crisp gaps
    row_cells = []
    col_widths = []
    for idx, c_tbl in enumerate(inner_cells):
        row_cells.append(c_tbl)
        col_widths.append(card_w)
        if idx < len(inner_cells) - 1:
            row_cells.append("")
            col_widths.append(gap)

    grid = Table([row_cells], colWidths=col_widths)
    grid.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    return grid


def _status_pill(status: str) -> Table:
    fg, bg = (
        (EMERALD_DARK, EMERALD_SOFT) if status == "Strong"
        else ((AMBER_DARK, AMBER_SOFT) if status == "Watch" else (ROSE_DARK, ROSE_SOFT))
    )
    pill_st = ParagraphStyle("pill", fontName="Helvetica-Bold", fontSize=6.8, textColor=fg, alignment=TA_CENTER, leading=8)
    pill = Table([[Paragraph(status.upper(), pill_st)]], colWidths=[42])
    pill.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("TOPPADDING", (0, 0), (-1, -1), 2.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("ROUNDEDCORNERS", [4]),
    ]))
    return pill


def _build_performance_table(rows: List[Dict[str, Any]], avail: float, st: Dict[str, ParagraphStyle]) -> Table:
    headers = [
        Paragraph("Segment / Category", st["tbl_hdr"]),
        Paragraph("Orders", st["tbl_hdr_r"]),
        Paragraph("Revenue", st["tbl_hdr_r"]),
        Paragraph("Profit", st["tbl_hdr_r"]),
        Paragraph("Margin", st["tbl_hdr_r"]),
        Paragraph("Share", st["tbl_hdr_r"]),
        Paragraph("Status", ParagraphStyle("sh", parent=st["tbl_hdr"], alignment=TA_CENTER)),
    ]
    data: List[List[Any]] = [headers]

    if not rows:
        data.append([Paragraph("No segmented breakdown available.", st["tbl_cell"]), "", "", "", "", "", ""])
    else:
        for r in rows[:7]:
            data.append([
                Paragraph(_escape_xml(r["segment"][:32]), st["tbl_cell"]),
                Paragraph(f"{r['orders']:,}", st["tbl_cell_r"]),
                Paragraph(_fmt_currency(r["revenue"]), st["tbl_cell_r"]),
                Paragraph(_fmt_currency(r["profit"]), st["tbl_cell_r"]),
                Paragraph(f"{r['margin']:.1f}%" if r["margin"] is not None else "N/A", st["tbl_cell_r"]),
                Paragraph(f"{r['share']:.1f}%", st["tbl_cell_r"]),
                _status_pill(r["status"]),
            ])

    widths = [avail * 0.30, avail * 0.10, avail * 0.14, avail * 0.13, avail * 0.11, avail * 0.10, avail * 0.12]
    tbl = Table(data, colWidths=widths)
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, SLATE_50]),
        ("LINEBELOW", (0, 0), (-1, -1), 0.5, SLATE_200),
        ("BOX", (0, 0), (-1, -1), 0.7, SLATE_200),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ALIGN", (6, 1), (6, -1), "CENTER"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
    ]))
    return tbl


def _build_anomaly_cards(anomalies: List[Dict[str, Any]], avail: float, st: Dict[str, ParagraphStyle]) -> Table:
    rows = []
    for item in anomalies[:3]:
        sev = item.get("severity", "watch")
        accent = ROSE if sev == "risk" else (AMBER if sev == "watch" else EMERALD)
        bg = ROSE_SOFT if sev == "risk" else (AMBER_SOFT if sev == "watch" else EMERALD_SOFT)

        text_col = [
            Paragraph(_escape_xml(item["title"]), st["card_title"]),
            Paragraph(_escape_xml(item["detail"]), st["card_body"]),
        ]
        card = Table(
            [[AlertDot(sev), text_col]],
            colWidths=[24, avail - 34],
        )
        card.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), bg),
            ("BOX", (0, 0), (-1, -1), 0.6, SLATE_200),
            ("LINEBEFORE", (0, 0), (0, -1), 3.0, accent),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("ROUNDEDCORNERS", [5]),
        ]))
        rows.append([card])

    wrapper = Table(rows, colWidths=[avail])
    wrapper.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return wrapper


def _build_recommendations_grid(recs: List[Dict[str, str]], avail: float, st: Dict[str, ParagraphStyle]) -> Table:
    gap = 8
    card_w = (avail - gap) / 2
    tone_map = {
        "indigo": INDIGO,
        "emerald": EMERALD,
        "rose": ROSE,
        "amber": AMBER,
    }

    cards = []
    for rec in recs[:4]:
        badge_color = tone_map.get(rec.get("tone", "indigo"), INDIGO)
        badge_tbl = Table([[Paragraph(rec["badge"].upper(), st["badge_text"])]], colWidths=[66])
        badge_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), badge_color),
            ("TOPPADDING", (0, 0), (-1, -1), 2),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
            ("ROUNDEDCORNERS", [4]),
        ]))

        card = Table(
            [
                [badge_tbl],
                [Paragraph(_escape_xml(rec["title"]), st["card_title"])],
                [Paragraph(_escape_xml(rec["detail"]), st["card_body"])],
            ],
            colWidths=[card_w],
        )
        card.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), SLATE_50),
            ("BOX", (0, 0), (-1, -1), 0.7, SLATE_200),
            ("LINEABOVE", (0, 0), (-1, 0), 2.0, badge_color),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("ROUNDEDCORNERS", [5]),
        ]))
        cards.append(card)

    while len(cards) < 4:
        cards.append("")

    grid = Table(
        [
            [cards[0], "", cards[1]],
            [cards[2], "", cards[3]],
        ],
        colWidths=[card_w, gap, card_w],
    )
    grid.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    return grid


# ══════════════════════════════════════════════════════════════════════════════
# 4. PDF COMPILATION & PUBLIC ENTRYPOINT
# ══════════════════════════════════════════════════════════════════════════════

def compile_pdf(
    analysis: Dict[str, Any],
    chart_bufs: Tuple[io.BytesIO, io.BytesIO],
    meta: Dict[str, Any],
    narrative_bullets: List[str],
    recommendations: List[Dict[str, str]],
    forecast_html: str,
) -> bytes:
    out = io.BytesIO()
    st = _build_styles()
    avail = PAGE_W - 2 * MARGIN
    dataset_name = meta.get("dataset_name", "Enterprise Dataset")

    doc = BaseDocTemplate(
        out,
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=1.2 * cm,
        bottomMargin=1.35 * cm,
    )
    frame = Frame(MARGIN, doc.bottomMargin, avail, PAGE_H - doc.topMargin - doc.bottomMargin, id="normal")
    doc.addPageTemplates([
        PageTemplate(
            id="main",
            frames=[frame],
            onPage=lambda c, d: _draw_page_chrome(c, d, dataset_name),
        )
    ])

    story: List[Any] = []
    ist_now = datetime.now(ZoneInfo("Asia/Kolkata")).strftime("%d %b %Y, %H:%M IST")
    user_name = meta.get("user_name") or "InsightIQ Analyst"
    company_name = meta.get("company_name") or "InsightIQ Enterprise"

    # ── PAGE 1: Header Banner ─────────────────────────────────────────────────
    banner_data = [
        [
            Paragraph("INSIGHTIQ  •  EXECUTIVE DECISION BRIEF", st["brand_kicker"]),
            Paragraph(f"Generated {ist_now}", st["meta_right"]),
        ],
        [
            Paragraph(f"<b>{_escape_xml(dataset_name)}</b>", st["report_title"]),
            "",
        ],
        [
            Paragraph(
                f"Prepared for <b>{_escape_xml(user_name)}</b> ({_escape_xml(company_name)})",
                st["meta_text"],
            ),
            Paragraph(
                f"Period: <b>{_escape_xml(meta.get('date_range', 'N/A'))}</b>  •  "
                f"<b>{meta.get('total_rows', 0):,}</b> rows",
                st["meta_right"],
            ),
        ],
    ]
    banner = Table(banner_data, colWidths=[avail * 0.56, avail * 0.44])
    banner.setStyle(TableStyle([
        ("SPAN", (0, 1), (1, 1)),
        ("BACKGROUND", (0, 0), (-1, -1), NAVY),
        ("LINEBEFORE", (0, 0), (0, -1), 4.5, INDIGO),
        ("TOPPADDING", (0, 0), (-1, 0), 10),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 2),
        ("TOPPADDING", (0, 1), (-1, 1), 2),
        ("BOTTOMPADDING", (0, 1), (-1, 1), 4),
        ("TOPPADDING", (0, 2), (-1, 2), 2),
        ("BOTTOMPADDING", (0, 2), (-1, 2), 11),
        ("LEFTPADDING", (0, 0), (-1, -1), 14),
        ("RIGHTPADDING", (0, 0), (-1, -1), 14),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ROUNDEDCORNERS", [6]),
    ]))
    story.append(banner)
    story.append(Spacer(1, 0.45 * cm))

    # ── PAGE 1: 6-Card KPI Row ────────────────────────────────────────────────
    story.append(Paragraph("01  CORE PERFORMANCE SNAPSHOT", st["section_heading"]))
    story.append(Spacer(1, 0.12 * cm))
    story.append(ColoredHR(avail, height=1.2, color=INDIGO))
    story.append(Spacer(1, 0.25 * cm))
    story.append(KeepTogether([_build_kpi_row(analysis.get("kpis", {}), avail, st)]))
    story.append(Spacer(1, 0.45 * cm))

    # ── PAGE 1: Embedded 300-DPI Charts (Side-by-Side) ────────────────────────
    story.append(Paragraph("02  VISUAL PERFORMANCE &amp; BREAKDOWN", st["section_heading"]))
    story.append(Spacer(1, 0.12 * cm))
    story.append(ColoredHR(avail, height=1.2, color=INDIGO))
    story.append(Spacer(1, 0.25 * cm))

    c1_w = avail * 0.555
    c2_w = avail * 0.425
    chart_h = 5.4 * cm
    buf1, buf2 = chart_bufs
    charts_tbl = Table(
        [[
            Image(buf1, width=c1_w, height=chart_h, kind="proportional"),
            "",
            Image(buf2, width=c2_w, height=chart_h, kind="proportional"),
        ]],
        colWidths=[c1_w, avail * 0.02, c2_w],
    )
    charts_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, 0), SLATE_50),
        ("BACKGROUND", (2, 0), (2, 0), SLATE_50),
        ("BOX", (0, 0), (0, 0), 0.7, SLATE_200),
        ("BOX", (2, 0), (2, 0), 0.7, SLATE_200),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("ROUNDEDCORNERS", [5]),
    ]))
    story.append(KeepTogether([charts_tbl]))
    story.append(Spacer(1, 0.45 * cm))

    # ── PAGE 1: Executive Narrative Callout Box ───────────────────────────────
    story.append(Paragraph("03  EXECUTIVE NARRATIVE", st["section_heading"]))
    story.append(Spacer(1, 0.12 * cm))
    story.append(ColoredHR(avail, height=1.2, color=INDIGO))
    story.append(Spacer(1, 0.22 * cm))

    bullet_rows = [[Paragraph(f"•  {b}", st["bullet"])] for b in narrative_bullets]
    callout = Table(bullet_rows, colWidths=[avail])
    callout.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), SLATE_50),
        ("BOX", (0, 0), (-1, -1), 0.7, SLATE_200),
        ("LINEBEFORE", (0, 0), (0, -1), 3.5, INDIGO),
        ("TOPPADDING", (0, 0), (-1, 0), 8),
        ("BOTTOMPADDING", (0, -1), (-1, -1), 8),
        ("TOPPADDING", (0, 1), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -2), 2),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("ROUNDEDCORNERS", [5]),
    ]))
    story.append(KeepTogether([callout]))

    # ── PAGE 2: Deep Dive, Anomalies & Action Plan ────────────────────────────
    story.append(PageBreak())
    story.append(Spacer(1, 0.2 * cm))

    # 04 Structured Performance Table
    story.append(Paragraph("04  SEGMENT &amp; CATEGORY PERFORMANCE MATRIX", st["section_heading"]))
    story.append(Spacer(1, 0.10 * cm))
    story.append(ColoredHR(avail, height=1.2, color=INDIGO))
    story.append(Spacer(1, 0.20 * cm))
    story.append(KeepTogether([_build_performance_table(analysis.get("performance_rows", []), avail, st)]))
    story.append(Spacer(1, 0.42 * cm))

    # 05 AI-Detected Anomalies & Risk Radar + 30-Day Outlook
    story.append(Paragraph("05  AI ANOMALY RADAR &amp; 30-DAY OUTLOOK", st["section_heading"]))
    story.append(Spacer(1, 0.10 * cm))
    story.append(ColoredHR(avail, height=1.2, color=INDIGO))
    story.append(Spacer(1, 0.20 * cm))
    story.append(KeepTogether([_build_anomaly_cards(analysis.get("anomalies", []), avail, st)]))

    outlook_box = Table(
        [[Paragraph(f"<b>30-Day Predictive Outlook:</b> {forecast_html}", st["card_body"])]],
        colWidths=[avail],
    )
    outlook_box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), INDIGO_SOFT),
        ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#C7D2FE")),
        ("LINEBEFORE", (0, 0), (0, -1), 3.0, INDIGO),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("ROUNDEDCORNERS", [5]),
    ]))
    story.append(KeepTogether([outlook_box]))
    story.append(Spacer(1, 0.42 * cm))

    # 06 Prioritized Recommendations Grid
    story.append(Paragraph("06  PRIORITIZED STRATEGIC ACTION PLAN", st["section_heading"]))
    story.append(Spacer(1, 0.10 * cm))
    story.append(ColoredHR(avail, height=1.2, color=INDIGO))
    story.append(Spacer(1, 0.22 * cm))
    story.append(KeepTogether([_build_recommendations_grid(recommendations, avail, st)]))

    doc.build(story)

    for buf in chart_bufs:
        if buf is not None:
            buf.close()
    gc.collect()

    pdf_bytes = out.getvalue()
    out.close()
    return pdf_bytes


def generate_report(
    df: pd.DataFrame,
    dataset_name: str = "Data Report",
    user_name: str = "",
    company_name: str = "",
    file_name: str = "",
) -> bytes:
    df_clean = _clean_for_pdf(df)
    analysis = load_and_analyse(df_clean)

    narrative_bullets = generate_narrative_bullets(analysis)
    recommendations = generate_recommendations(analysis)
    forecast_html = generate_forecast_summary(df_clean)

    date_range = "N/A"
    if "date" in df_clean.columns:
        min_date, max_date = df_clean["date"].min(), df_clean["date"].max()
        if pd.notnull(min_date) and pd.notnull(max_date):
            date_range = f"{min_date.strftime('%Y-%m-%d')} to {max_date.strftime('%Y-%m-%d')}"

    meta = {
        "total_rows": len(df_clean),
        "date_range": date_range,
        "dataset_name": dataset_name,
        "user_name": user_name,
        "company_name": company_name,
        "file_name": file_name,
    }

    chart_bufs = build_page1_charts(analysis)
    return compile_pdf(analysis, chart_bufs, meta, narrative_bullets, recommendations, forecast_html)
