import re
import sys

file_path = r'c:\buisness_dashboard\data-processing\src\modules\report_generator.py'

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# We will replace `def build_financial_charts` up to `def build_profiling_charts`
match = re.search(r'def build_financial_charts.*?(?=def build_profiling_charts)', content, re.DOTALL)
if not match:
    print("Could not find build_financial_charts")
    sys.exit(1)

prefix = content[:match.start()]
suffix = content[match.end():]

new_content = """def _render_statistical_deep_dive(ax, df, metric_reason=""):
    # Clear and style the box
    ax.add_patch(plt.Rectangle((0.05, 0.05), 0.9, 0.9, transform=ax.transAxes, facecolor="#f8fafc", edgecolor="#cbd5e1", zorder=3, lw=1.5, ls="--"))
    ax.text(0.5, 0.88, "Statistical Deep Dive", ha="center", va="center", transform=ax.transAxes, color="#0f172a", fontsize=10, fontweight="bold")
    
    if metric_reason:
        ax.text(0.5, 0.78, f"({metric_reason})", ha="center", va="center", transform=ax.transAxes, color="#64748b", fontsize=7.5, style='italic')

    # Calculate some stats
    if "amount" in df.columns:
        std_dev = df["amount"].std()
        skew = df["amount"].skew()
        
        stats_text = ""
        if not pd.isna(std_dev):
            stats_text += f"Revenue Std. Dev: {_fmt_millions(std_dev, None)}\\n"
        if not pd.isna(skew):
            stats_text += f"Revenue Skewness: {skew:.2f}\\n"
            
        if "date" in df.columns:
            top_days = df.groupby(df["date"].dt.date)["amount"].sum().nlargest(3)
            if not top_days.empty:
                stats_text += "\\nTop 3 Revenue Days:\\n"
                for date, amt in top_days.items():
                    stats_text += f"• {date}: {_fmt_millions(amt, None)}\\n"
                    
        ax.text(0.1, 0.65, stats_text, ha="left", va="top", transform=ax.transAxes, color="#334155", fontsize=8.5, linespacing=1.6)
    else:
        ax.text(0.5, 0.5, "Insufficient data for deep dive", ha="center", va="center", transform=ax.transAxes, color="#64748b", fontsize=9)

    ax.set_xticks([])
    ax.set_yticks([])
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_visible(False)
    ax.spines["bottom"].set_visible(False)


def build_financial_charts(analysis: Dict[str, Any], df: pd.DataFrame) -> Tuple[io.BytesIO, io.BytesIO, io.BytesIO, io.BytesIO]:
    monthly  = analysis.get("monthly_trend", [])
    cat_rev  = analysis.get("category_revenue", [])

    # ── Chart 1: Revenue vs Profit line chart ─────────────────────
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

    # ── Chart 2: Top-5 category bar chart ─────────────────────────
    fig2, ax2 = plt.subplots(figsize=(7.5, 3.8), dpi=300)
    cat_len = len(cat_rev)
    chart_title = f"Top {cat_len} Product Categories by Revenue" if cat_len > 0 and cat_len < 5 else "Top 5 Product Categories by Revenue"
    _apply_clean_style(ax2, chart_title)
    if cat_rev:
        labels = [c["category"] for c in cat_rev]
        values = [c["revenue"] or 0 for c in cat_rev]
        colors_used = CATEGORY_COLORS[:len(labels)]
        bars = ax2.barh(labels[::-1], values[::-1], color=colors_used[::-1], height=0.55, edgecolor="none")
        for bar in bars:
            w = bar.get_width()
            ax2.text(w * 1.01, bar.get_y() + bar.get_height() / 2, _fmt_millions(w, None), va="center", ha="left", fontsize=7.5, color="#334155")
        ax2.spines["bottom"].set_visible(False)
        ax2.xaxis.set_visible(False)
        ax2.set_xlim(0, max(values) * 1.18)
    else:
        ax2.text(0.5, 0.5, "No category data available", ha="center", va="center", transform=ax2.transAxes, color="#94a3b8")
    fig2.tight_layout(pad=1.5)
    buf2 = io.BytesIO()
    fig2.savefig(buf2, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig2)
    buf2.seek(0)

    # ── Chart 3: Revenue Contribution by Region (Pie Chart) ────────
    fig3, ax3 = plt.subplots(figsize=(7.5, 3.8), dpi=300)
    fig3.patch.set_facecolor(CHT_BG)
    ax3.set_facecolor(CHT_BG)
    ax3.set_title("Revenue Contribution by Region", fontsize=10, fontweight="bold", color="#0f172a", pad=10, loc="left")
    
    has_region_var = "region" in df.columns and "amount" in df.columns and df["region"].nunique() > 1
    
    if has_region_var:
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
                ax3.legend(wedges, reg_rev.index, title="Regions", loc="center left", bbox_to_anchor=(1, 0, 0.5, 1), fontsize=7)
        else:
            _render_statistical_deep_dive(ax3, df, "No Region Data")
    else:
        _render_statistical_deep_dive(ax3, df, "Insufficient Region Variance")
        
    fig3.tight_layout(pad=1.5)
    buf3 = io.BytesIO()
    fig3.savefig(buf3, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig3)
    buf3.seek(0)
    
    # ── Chart 4: Discount vs Profit Margin Scatter ──────────────────
    fig4, ax4 = plt.subplots(figsize=(7.5, 3.8), dpi=300)
    _apply_clean_style(ax4, "Discount vs. Profit Margin")
    
    has_discount_var = "discount" in df.columns and "profit" in df.columns and "amount" in df.columns and df["discount"].var() > 0
    
    if has_discount_var:
        valid_df = df.dropna(subset=["discount", "profit", "amount"])
        valid_df = valid_df[valid_df["amount"] > 0].copy()
        if not valid_df.empty:
            valid_df["margin"] = (valid_df["profit"] / valid_df["amount"]) * 100
            ax4.scatter(valid_df["discount"] * 100, valid_df["margin"], alpha=0.5, color=CHT_TEAL, s=20)
            ax4.set_xlabel("Discount (%)", fontsize=8, color="#64748b")
            ax4.set_ylabel("Profit Margin (%)", fontsize=8, color="#64748b")
            ax4.axhline(0, color=CHT_ROSE, linestyle="--", linewidth=1)
        else:
            _render_statistical_deep_dive(ax4, df, "No Valid Discount Data")
    else:
        _render_statistical_deep_dive(ax4, df, "Insufficient Discount Variance")
        
    fig4.tight_layout(pad=1.5)
    buf4 = io.BytesIO()
    fig4.savefig(buf4, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig4)
    buf4.seek(0)

    gc.collect()
    return buf1, buf2, buf3, buf4


"""

final_content = prefix + new_content + suffix

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(final_content)

print("Patch 2 applied successfully.")
