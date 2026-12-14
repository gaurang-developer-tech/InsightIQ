import re
import sys

file_path = r'c:\buisness_dashboard\data-processing\src\modules\report_generator.py'

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# We want to replace everything from "def _apply_clean_style" to the end.
match = re.search(r'def _apply_clean_style.*', content, re.DOTALL)
if not match:
    print("Could not find _apply_clean_style")
    sys.exit(1)

prefix = content[:match.start()]

new_content = """def _apply_clean_style(ax: plt.Axes, title: str) -> None:
    \"\"\"Applies a minimal, professional chart style.\"\"\"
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
    ax.set_title(title, fontsize=10, fontweight="bold", color="#0f172a",
                 pad=10, loc="left")


def _fmt_millions(x: float, _) -> str:
    if abs(x) >= 1_000_000:
        return f"${x/1_000_000:.1f}M"
    if abs(x) >= 1_000:
        return f"${x/1_000:.0f}K"
    return f"${x:.0f}"


def build_financial_charts(analysis: Dict[str, Any], df: pd.DataFrame) -> Tuple[io.BytesIO, io.BytesIO, io.BytesIO, io.BytesIO]:
    monthly  = analysis.get("monthly_trend", [])
    cat_rev  = analysis.get("category_revenue", [])

    # ── Chart 1: Revenue vs Profit line chart ─────────────────────
    fig1, ax1 = plt.subplots(figsize=(7.5, 3.0), dpi=300)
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
    fig1.tight_layout()
    buf1 = io.BytesIO()
    fig1.savefig(buf1, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig1)
    buf1.seek(0)

    # ── Chart 2: Top-5 category bar chart ─────────────────────────
    fig2, ax2 = plt.subplots(figsize=(7.5, 3.4), dpi=300)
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
    fig2.tight_layout()
    buf2 = io.BytesIO()
    fig2.savefig(buf2, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig2)
    buf2.seek(0)

    # ── Chart 3: Revenue Contribution by Region (Pie Chart) ────────
    fig3, ax3 = plt.subplots(figsize=(7.5, 3.4), dpi=300)
    fig3.patch.set_facecolor(CHT_BG)
    ax3.set_facecolor(CHT_BG)
    ax3.set_title("Revenue Contribution by Region", fontsize=10, fontweight="bold", color="#0f172a", pad=10, loc="left")
    if "region" in df.columns and "amount" in df.columns:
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
            ax3.text(0.5, 0.5, "No regional data available", ha="center", va="center", transform=ax3.transAxes, color="#94a3b8")
    else:
        ax3.text(0.5, 0.5, "No regional data available", ha="center", va="center", transform=ax3.transAxes, color="#94a3b8")
    fig3.tight_layout()
    buf3 = io.BytesIO()
    fig3.savefig(buf3, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig3)
    buf3.seek(0)
    
    # ── Chart 4: Discount vs Profit Margin Scatter ──────────────────
    fig4, ax4 = plt.subplots(figsize=(7.5, 3.4), dpi=300)
    _apply_clean_style(ax4, "Discount vs. Profit Margin")
    if "discount" in df.columns and "profit" in df.columns and "amount" in df.columns:
        valid_df = df.dropna(subset=["discount", "profit", "amount"])
        valid_df = valid_df[valid_df["amount"] > 0].copy()
        if not valid_df.empty:
            valid_df["margin"] = (valid_df["profit"] / valid_df["amount"]) * 100
            ax4.scatter(valid_df["discount"] * 100, valid_df["margin"], alpha=0.5, color=CHT_TEAL, s=20)
            ax4.set_xlabel("Discount (%)", fontsize=8, color="#64748b")
            ax4.set_ylabel("Profit Margin (%)", fontsize=8, color="#64748b")
            ax4.axhline(0, color=CHT_ROSE, linestyle="--", linewidth=1)
        else:
            ax4.add_patch(plt.Rectangle((0.1, 0.2), 0.8, 0.6, transform=ax4.transAxes, facecolor="#f1f5f9", edgecolor="#cbd5e1", zorder=3))
            ax4.text(0.5, 0.5, "Data requirement not met for this visualization.", ha="center", va="center", transform=ax4.transAxes, color="#64748b", fontsize=9, zorder=4)
            ax4.set_xticks([])
            ax4.set_yticks([])
    else:
        ax4.add_patch(plt.Rectangle((0.1, 0.2), 0.8, 0.6, transform=ax4.transAxes, facecolor="#f1f5f9", edgecolor="#cbd5e1", zorder=3))
        ax4.text(0.5, 0.5, "Data requirement not met for this visualization.", ha="center", va="center", transform=ax4.transAxes, color="#64748b", fontsize=9, zorder=4)
        ax4.set_xticks([])
        ax4.set_yticks([])
    fig4.tight_layout()
    buf4 = io.BytesIO()
    fig4.savefig(buf4, format="png", bbox_inches="tight", facecolor=CHT_BG)
    plt.close(fig4)
    buf4.seek(0)

    gc.collect()
    return buf1, buf2, buf3, buf4


def build_profiling_charts(df: pd.DataFrame) -> Tuple[io.BytesIO, io.BytesIO]:
    # Chart 1: Missing values bar chart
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
    
    # Chart 2: Data Types Distribution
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
# 3. PDF COMPILATION  (ReportLab)
# ══════════════════════════════════════════════════════════════════

PAGE_W, PAGE_H = A4
MARGIN = 1.8 * cm

class ColoredHR(Flowable):
    def __init__(self, width, height=1, color=SLATE_200):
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
    defs = {
        "report_title": ParagraphStyle(
            "report_title",
            fontName="Helvetica-Bold",
            fontSize=20,
            textColor=WHITE,
            leading=26,
            alignment=TA_LEFT,
        ),
        "report_subtitle": ParagraphStyle(
            "report_subtitle",
            fontName="Helvetica",
            fontSize=9,
            textColor=colors.HexColor("#a5b4fc"),
            leading=13,
            alignment=TA_LEFT,
        ),
        "section_heading": ParagraphStyle(
            "section_heading",
            fontName="Helvetica-Bold",
            fontSize=10,
            textColor=INDIGO_DARK,
            leading=14,
            spaceAfter=4,
        ),
        "kpi_value": ParagraphStyle(
            "kpi_value",
            fontName="Helvetica-Bold",
            fontSize=16,
            textColor=NAVY,
            leading=20,
            alignment=TA_CENTER,
        ),
        "kpi_label": ParagraphStyle(
            "kpi_label",
            fontName="Helvetica",
            fontSize=7.5,
            textColor=SLATE_500,
            leading=10,
            alignment=TA_CENTER,
        ),
        "body": ParagraphStyle(
            "body",
            fontName="Helvetica",
            fontSize=8.5,
            textColor=SLATE_700,
            leading=13,
        ),
        "bullet": ParagraphStyle(
            "bullet",
            fontName="Helvetica",
            fontSize=8.5,
            textColor=SLATE_700,
            leading=13,
            leftIndent=12,
            spaceAfter=5,
        ),
        "footer": ParagraphStyle(
            "footer",
            fontName="Helvetica",
            fontSize=7,
            textColor=SLATE_500,
            alignment=TA_CENTER,
        ),
    }
    return defs


def _draw_header_bg(c: rl_canvas.Canvas, doc: BaseDocTemplate) -> None:
    \"\"\"Draw the navy header band on page 1, and footers on every page.\"\"\"
    c.saveState()
    
    if doc.page == 1:
        c.setFillColor(NAVY)
        c.rect(0, PAGE_H - 2.8 * cm, PAGE_W, 2.8 * cm, fill=True, stroke=False)
        c.setFillColor(INDIGO)
        c.rect(0, PAGE_H - 2.8 * cm, 5 * mm, 2.8 * cm, fill=True, stroke=False)

    c.setFillColor(SLATE_500)
    c.setFont("Helvetica", 7)
    c.drawString(MARGIN, 0.6 * cm, f"InsightIQ Data Report  •  Confidential  •  Generated {datetime.now().strftime('%d %B %Y %H:%M')}")
    c.drawRightString(PAGE_W - MARGIN, 0.6 * cm, f"Page {doc.page} of 2")
    c.restoreState()


def _kpi_table(kpis: Dict[str, Any], st: Dict[str, ParagraphStyle]) -> Table:
    rev   = kpis.get("total_revenue")
    prof  = kpis.get("total_profit")
    marg  = kpis.get("profit_margin_pct")
    mom   = kpis.get("latest_mom_growth_pct")
    ord_  = kpis.get("total_orders")
    aov   = kpis.get("avg_order_value")

    def fmt_currency(v):
        if v is None: return "N/A"
        if abs(v) >= 1_000_000: return f"${v/1_000_000:.2f}M"
        if abs(v) >= 1_000:     return f"${v/1_000:.1f}K"
        return f"${v:,.0f}"

    def fmt_pct(v, plus=False):
        if v is None: return "N/A"
        sign = "+" if (plus and v > 0) else ""
        return f"{sign}{v:.1f}%"

    metrics = [
        ("Total Revenue",    fmt_currency(rev),  None),
        ("Total Profit",     fmt_currency(prof),  None),
        ("Profit Margin",    fmt_pct(marg),       "emerald" if (marg or 0) > 10 else "rose"),
        ("MoM Growth",       fmt_pct(mom, True),  "emerald" if (mom or 0) > 0 else "rose"),
        ("Total Rows",       f"{ord_:,}" if ord_ else "N/A", None),
        ("Avg Order Value",  fmt_currency(aov),   None),
    ]

    cards = []
    for label, value, sentiment in metrics:
        val_color = EMERALD if sentiment == "emerald" else (ROSE if sentiment == "rose" else NAVY)
        val_style = ParagraphStyle("kv", parent=st["kpi_value"], textColor=val_color)
        
        cell_tbl = Table(
            [[Paragraph(value, val_style)], [Paragraph(label, st["kpi_label"])]],
            colWidths=[None]
        )
        cell_tbl.setStyle(TableStyle([
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))
        cards.append(cell_tbl)

    col_w = (PAGE_W - 2 * MARGIN) / 3
    rows = [cards[0:3], cards[3:6]]

    tbl = Table(rows, colWidths=[col_w] * 3)
    tbl.setStyle(TableStyle([
        ("BACKGROUND",   (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
        ("BOX",          (0, 0), (-1, -1), 1, colors.HexColor("#e2e8f0")),
        ("INNERGRID",    (0, 0), (-1, -1), 4, WHITE), 
        ("ALIGN",        (0, 0), (-1, -1), "CENTER"),
        ("VALIGN",       (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING",   (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING",(0, 0), (-1, -1), 10),
        ("LEFTPADDING",  (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("ROUNDEDCORNERS", [6]),
    ]))
    return tbl


def _raw_data_table(df: pd.DataFrame, avail: float) -> Table:
    preview = df.head(10).copy()
    for col in preview.select_dtypes(include=['datetime64', 'datetime64[ns]']).columns:
        preview[col] = preview[col].dt.strftime('%Y-%m-%d')
    for col in preview.select_dtypes(include=['object']).columns:
        preview[col] = preview[col].astype(str).apply(lambda x: x[:12] + ".." if len(x) > 12 else x)
        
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
        
    tbl = Table(data, width=avail)
    tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), INDIGO),
        ('TEXTCOLOR', (0, 0), (-1, 0), WHITE),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 7),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 4),
        ('TOPPADDING', (0, 0), (-1, 0), 4),
        ('BACKGROUND', (0, 1), (-1, -1), SLATE_100),
        ('GRID', (0, 0), (-1, -1), 0.5, SLATE_200),
        ('FONTSIZE', (0, 1), (-1, -1), 6.5),
        ('TEXTCOLOR', (0, 1), (-1, -1), SLATE_700),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [WHITE, SLATE_100])
    ]))
    return tbl


def _data_quality_table(metadata: Dict[str, Any], avail: float, st: Dict[str, ParagraphStyle]) -> Table:
    row1 = [
        Paragraph(f"<b>File:</b> {metadata.get('file_name', 'N/A')}", st["body"]),
        Paragraph(f"<b>Total Rows:</b> {metadata.get('total_rows', 0):,}", st["body"]),
    ]
    row2 = [
        Paragraph(f"<b>Total Columns:</b> {metadata.get('columns_analyzed', 0):,}", st["body"]),
        Paragraph(f"<b>Memory Usage:</b> {metadata.get('memory_mb', 'N/A')} MB", st["body"]),
    ]
    row3 = [
        Paragraph(f"<b>Missing Values (Overall):</b> {metadata.get('missing_pct', 0):.1f}%", st["body"]),
        Paragraph(f"<b>Date Range:</b> {metadata.get('date_range', 'N/A')}", st["body"]),
    ]
    
    tbl = Table([row1, row2, row3], colWidths=[avail/2, avail/2])
    tbl.setStyle(TableStyle([
        ("ALIGN", (0, 0), (-1, -1), "LEFT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("BACKGROUND", (0, 0), (-1, -1), WHITE),
        ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
        ("ROUNDEDCORNERS", [4]),
    ]))
    return tbl


def compile_pdf(
    analysis: Dict[str, Any],
    df: pd.DataFrame,
    chart_bufs: List[io.BytesIO],
    pandas_metadata: Dict[str, Any],
    is_transactional: bool
) -> bytes:
    out   = io.BytesIO()
    st    = _build_styles()
    avail = PAGE_W - 2 * MARGIN

    doc = BaseDocTemplate(
        out,
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=3.4 * cm,
        bottomMargin=1.4 * cm,
    )
    frame = Frame(
        MARGIN, doc.bottomMargin,
        avail, PAGE_H - doc.topMargin - doc.bottomMargin,
        id="normal",
    )
    
    doc.addPageTemplates([
        PageTemplate(id="main", frames=[frame], onPage=_draw_header_bg),
    ])

    story = []

    # ── Page 1: Header Block ───────────────────────────────────────
    story.append(Spacer(1, 0.1 * cm))
    
    dataset_name = pandas_metadata.get("dataset_name", "Data Report")
    user_name = pandas_metadata.get("user_name", "")
    if not user_name or user_name.lower() == "system administrator":
        user_name = "InsightIQ User"
    company_name = pandas_metadata.get("company_name", "")
    
    header_title = Paragraph(f"<b>Executive Data Report</b>: {dataset_name}", st["report_title"])
    subtitle_text = "Generated by InsightIQ AI"
    if user_name:
        subtitle_text += f" for {user_name}"
    if company_name:
        subtitle_text += f" ({company_name})"
    
    header_subtitle = Paragraph(subtitle_text, st["report_subtitle"])
    
    story.append(header_title)
    story.append(Spacer(1, 4))
    story.append(header_subtitle)
    story.append(Spacer(1, 1.0 * cm))

    # ── Dataset Profile Section ────────────────────────────────────
    story.append(Paragraph("01  Data Quality & Schema", st["section_heading"]))
    story.append(ColoredHR(avail, color=INDIGO))
    story.append(Spacer(1, 0.3 * cm))
    
    story.append(KeepTogether([_data_quality_table(pandas_metadata, avail, st)]))
    story.append(Spacer(1, 0.6 * cm))

    # ── KPI Grid ───────────────────────────────────────────────────
    if is_transactional:
        story.append(Paragraph("02  Key Performance Indicators", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.3 * cm))
        story.append(KeepTogether([_kpi_table(analysis.get("kpis", {}), st)]))
        story.append(Spacer(1, 0.5 * cm))
        
        # Line chart on Page 1
        story.append(Paragraph("03  Primary Trend", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.2 * cm))
        if len(chart_bufs) > 0:
            img1 = Image(chart_bufs[0], width=avail, height=avail * (3.0 / 7.5))
            story.append(KeepTogether([img1]))
        
    else:
        # For non-transactional, we put AI insights on page 1 and the first profiling chart
        story.append(Paragraph("02  AI-Driven Insights", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.3 * cm))
        
        changes = analysis.get("noticeable_changes", [])
        if not changes:
            changes = ["No anomalies detected in the dataset. Schema validation successful."]

        bullet_icons = ["●", "●", "●"]
        icon_colors  = [CHT_BLUE, CHT_TEAL, CHT_AMBER]

        for i, insight in enumerate(changes):
            icon  = bullet_icons[i % len(bullet_icons)]
            icol  = colors.HexColor(icon_colors[i % len(icon_colors)])
            row   = [[
                Paragraph(f"<font color='#{icon_colors[i%3][1:]}'>{icon}</font>",
                          ParagraphStyle("ic", fontName="Helvetica-Bold", fontSize=10, textColor=icol, leading=14)),
                Paragraph(insight, st["bullet"]),
            ]]
            itbl = Table(row, colWidths=[1.0 * cm, avail - 1.0 * cm])
            itbl.setStyle(TableStyle([
                ("BACKGROUND",    (0, 0), (-1, -1), SLATE_100),
                ("LEFTPADDING",   (0, 0), (-1, -1), 8),
                ("RIGHTPADDING",  (0, 0), (-1, -1), 10),
                ("TOPPADDING",    (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                ("VALIGN",        (0, 0), (-1, -1), "TOP"),
                ("LINEABOVE",     (0, 0), (-1, 0), 2, colors.HexColor(icon_colors[i%3])),
                ("ROUNDEDCORNERS", [3]),
            ]))
            story.append(KeepTogether([itbl, Spacer(1, 0.25 * cm)]))
            
        story.append(Spacer(1, 0.5 * cm))
        story.append(Paragraph("03  Dataset Profiling", st["section_heading"]))
        story.append(ColoredHR(avail, color=INDIGO))
        story.append(Spacer(1, 0.2 * cm))
        if len(chart_bufs) > 0:
            img1 = Image(chart_bufs[0], width=avail, height=avail * (3.0 / 7.5))
            story.append(KeepTogether([img1]))

    # ── Page Break ─────────────────────────────────────────────────
    story.append(PageBreak())

    # ── Page 2: Analytical Deep Dive ───────────────────────────────
    story.append(Spacer(1, 0.5 * cm))
    story.append(Paragraph("04  Analytical Deep Dive", st["section_heading"]))
    story.append(ColoredHR(avail, color=INDIGO))
    story.append(Spacer(1, 0.3 * cm))

    chart_w = avail / 2 - 3 * mm
    chart_h = chart_w * (3.4 / 7.5)   

    if is_transactional and len(chart_bufs) >= 4:
        img2 = Image(chart_bufs[1],  width=chart_w, height=chart_h)
        img3 = Image(chart_bufs[2], width=chart_w, height=chart_h)
        img4 = Image(chart_bufs[3], width=chart_w, height=chart_h)
        tbl_preview = _raw_data_table(df, chart_w)
        
        chart_tbl = Table(
            [[img2, img3], [Spacer(1, 0.4*cm), Spacer(1, 0.4*cm)], [img4, tbl_preview]],
            colWidths=[chart_w + 3 * mm, chart_w + 3 * mm],
        )
        chart_tbl.setStyle(TableStyle([
            ("ALIGN",         (0, 0), (-1, -1), "CENTER"),
            ("VALIGN",        (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING",   (0, 0), (-1, -1), 2),
            ("RIGHTPADDING",  (0, 0), (-1, -1), 2),
            ("TOPPADDING",    (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
        ]))
        story.append(chart_tbl)
    elif len(chart_bufs) >= 2:
        img2 = Image(chart_bufs[1], width=chart_w, height=chart_h)
        tbl_preview = _raw_data_table(df, chart_w)
        chart_tbl = Table(
            [[img2, tbl_preview]],
            colWidths=[chart_w + 3 * mm, chart_w + 3 * mm],
        )
        chart_tbl.setStyle(TableStyle([
            ("ALIGN",         (0, 0), (-1, -1), "CENTER"),
            ("VALIGN",        (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING",   (0, 0), (-1, -1), 2),
            ("RIGHTPADDING",  (0, 0), (-1, -1), 2),
            ("TOPPADDING",    (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
        ]))
        story.append(chart_tbl)

    doc.build(story)

    for buf in chart_bufs:
        buf.close()
    gc.collect()

    pdf_bytes = out.getvalue()
    out.close()
    return pdf_bytes


def generate_report(df: pd.DataFrame, dataset_name: str = "Data Report", user_name: str = "", company_name: str = "", file_name: str = "") -> bytes:
    analysis  = load_and_analyse(df)
    
    total_rows = len(df)
    columns_analyzed = len(df.columns)
    memory_mb = round(df.memory_usage(deep=True).sum() / (1024 * 1024), 2)
    missing_pct = (df.isnull().sum().sum() / (df.shape[0] * df.shape[1])) * 100 if not df.empty else 0
    
    date_range = "N/A"
    if "date" in df.columns:
        min_date = df["date"].min()
        max_date = df["date"].max()
        if pd.notnull(min_date) and pd.notnull(max_date):
            date_range = f"{min_date.strftime('%Y-%m-%d')} to {max_date.strftime('%Y-%m-%d')}"
            
    pandas_metadata = {
        "total_rows": total_rows,
        "date_range": date_range,
        "columns_analyzed": columns_analyzed,
        "memory_mb": memory_mb,
        "missing_pct": missing_pct,
        "dataset_name": dataset_name,
        "user_name": user_name,
        "company_name": company_name,
        "file_name": file_name
    }
    
    req_cols = ["amount", "profit", "discount", "product_category"]
    is_transactional = all(col in df.columns for col in req_cols)
    
    if is_transactional:
        buf1, buf2, buf3, buf4 = build_financial_charts(analysis, df)
        chart_bufs = [buf1, buf2, buf3, buf4]
    else:
        buf1, buf2 = build_profiling_charts(df)
        chart_bufs = [buf1, buf2]
        
    pdf_bytes = compile_pdf(analysis, df, chart_bufs, pandas_metadata, is_transactional)
    return pdf_bytes
"""

final_content = prefix + new_content

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(final_content)

print("Patch applied successfully.")
