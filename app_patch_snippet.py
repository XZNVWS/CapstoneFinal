"""Modul aset ikon vektor (20 ikon Lucide + Material Symbols), logo, favicon, dan injeksi tema Light/Dark KriyaTrack."""

from __future__ import annotations

import base64
from pathlib import Path
from typing import Dict

import streamlit as st

# Palet resmi KriyaTrack — Deep Forest Green (Light & Dark Mode)
PALETTES: Dict[str, Dict[str, str]] = {
    "light": {
        "primary": "#173324",
        "logo": "#1F4135",
        "secondary": "#2E7D5B",
        "accent": "#7DA692",
        "soft": "#A8C3B5",
        "bg": "#F6F8F7",
        "sidebar": "#ECF2EE",
        "surface": "#FFFFFF",
        "surface_alt": "#F0F5F2",
        "text": "#173324",
        "text_muted": "#4F665B",
        "border": "#D5E0DA",
        "grid": "rgba(23, 51, 36, 0.09)",
        "hover_bg": "#FFFFFF",
        "hover_border": "#173324",
        "hover_text": "#173324",
        "badge_bg": "#E4EFE9",
        "badge_text": "#173324",
        "danger": "#B43C3C",
        "danger_bg": "#FBEAEA",
        "warning": "#9A6700",
        "warning_bg": "#FDF4DF",
        "success": "#1E6F4E",
        "success_bg": "#E4F3EC",
        "shadow": "0 2px 10px rgba(23, 51, 36, 0.06)",
    },
    "dark": {
        "primary": "#56B88A",
        "logo": "#7DA692",
        "secondary": "#2E7D5B",
        "accent": "#7DA692",
        "soft": "#3D6A56",
        "bg": "#0D1712",
        "sidebar": "#111E17",
        "surface": "#16261E",
        "surface_alt": "#1C3026",
        "text": "#ECF3EF",
        "text_muted": "#9BB3A7",
        "border": "#264234",
        "grid": "rgba(155, 179, 167, 0.14)",
        "hover_bg": "#1B2E25",
        "hover_border": "#56B88A",
        "hover_text": "#ECF3EF",
        "badge_bg": "#1F3B2E",
        "badge_text": "#9BE2BE",
        "danger": "#F07F7F",
        "danger_bg": "#3A1E1E",
        "warning": "#E8B959",
        "warning_bg": "#382C14",
        "success": "#65CFA0",
        "success_bg": "#173628",
        "shadow": "0 4px 16px rgba(0, 0, 0, 0.32)",
    },
}


def get_palette(dark_mode: bool = False) -> Dict[str, str]:
    return PALETTES["dark" if dark_mode else "light"]


# 20 ikon vektor Lucide-style resmi KriyaTrack (viewBox 24x24)
ICON_PATHS: Dict[str, str] = {
    "trending_up": '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    "inventory_box": '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    "shopping_bag": '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    "truck": '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    "calendar": '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
    "sliders": '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
    "upload": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    "download": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    "layers": '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    "tag": '<path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/>',
    "percent": '<line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    "database": '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    "clock": '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    "users": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    "sparkles": '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
    "bar_chart": '<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>',
    "check_circle": '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    "alert_triangle": '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/>',
    "refresh": '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    "wallet": '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    # Utilitas tema tambahan
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    "moon": '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
}

# Pemetaan ke Google Material Symbols (untuk konsistensi dengan UI web utama)
MATERIAL_ICON_MAP: Dict[str, str] = {
    "trending_up": "trending_up",
    "inventory_box": "inventory_2",
    "shopping_bag": "shopping_bag",
    "truck": "local_shipping",
    "calendar": "calendar_month",
    "sliders": "tune",
    "upload": "upload_file",
    "download": "download",
    "layers": "layers",
    "tag": "sell",
    "percent": "percent",
    "database": "database",
    "clock": "schedule",
    "users": "group",
    "sparkles": "auto_awesome",
    "bar_chart": "bar_chart",
    "check_circle": "check_circle",
    "alert_triangle": "warning",
    "refresh": "refresh",
    "wallet": "account_balance_wallet",
}


def _normalize_name(name: str) -> str:
    return name.strip().lower().replace("-", "_").replace(" ", "_")


def get_icon_svg(
    name: str,
    color: str = "#173324",
    size: int = 20,
    stroke_width: float = 1.9,
) -> str:
    """Mengembalikan elemen SVG inline untuk ikon KriyaTrack."""
    key = _normalize_name(name)
    body = ICON_PATHS.get(key, ICON_PATHS["layers"])
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
        f'viewBox="0 0 24 24" fill="none" stroke="{color}" '
        f'stroke-width="{stroke_width}" stroke-linecap="round" stroke-linejoin="round" '
        f'style="display:inline-block;vertical-align:middle;flex-shrink:0;">{body}</svg>'
    )


def icon_img_tag(
    name: str,
    color: str = "#173324",
    size: int = 20,
    stroke_width: float = 1.9,
    alt: str = "",
) -> str:
    """Merender ikon SVG sebagai tag <img> base64 agar aman di HTML/Markdown Streamlit."""
    svg = get_icon_svg(name=name, color=color, size=size, stroke_width=stroke_width)
    b64 = base64.b64encode(svg.encode("utf-8")).decode("ascii")
    return (
        f'<img src="data:image/svg+xml;base64,{b64}" width="{size}" height="{size}" '
        f'alt="{alt or name}" style="display:inline-block;vertical-align:middle;flex-shrink:0;"/>'
    )


def _load_asset_svg(candidates: tuple[str, ...]) -> str | None:
    assets_dir = Path("assets")
    for fname in candidates:
        fpath = assets_dir / fname
        if fpath.is_file():
            try:
                return fpath.read_text(encoding="utf-8")
            except OSError:
                continue
    return None


def brand_logo_svg(dark_mode: bool = False, height: int = 34) -> str:
    """Logo horizontal KriyaTrack. Jika file di assets/ tersedia, dapat menyesuaikan otomatis."""
    pal = get_palette(dark_mode)
    # Cek file logo custom jika ingin dipakai saat light mode
    custom = None if dark_mode else _load_asset_svg(("kriyatrack_logo.svg", "logo.svg"))
    if custom and "<svg" in custom:
        b64 = base64.b64encode(custom.encode("utf-8")).decode("ascii")
        return (
            f'<img src="data:image/svg+xml;base64,{b64}" height="{height}" '
            f'alt="KriyaTrack" style="display:inline-block;vertical-align:middle;"/>'
        )

    mark_bg = "#2E7D5B" if dark_mode else "#1F4135"
    word_color = pal["text"]
    sub_color = pal["text_muted"]
    return (
        f'<div style="display:inline-flex;align-items:center;gap:11px;">'
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{height}" height="{height}" viewBox="0 0 40 40" fill="none">'
        f'<rect width="40" height="40" rx="11" fill="{mark_bg}"/>'
        f'<path d="M12 11v18M12 21l10-10M16 17l11 12" stroke="#ECF3EF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<circle cx="28" cy="12" r="3" fill="#7DA692"/>'
        f'</svg>'
        f'<div style="line-height:1.15;">'
        f'<div style="font-size:1.18rem;font-weight:700;letter-spacing:-0.02em;color:{word_color};">KriyaTrack</div>'
        f'<div style="font-size:0.74rem;font-weight:500;color:{sub_color};">Analytics &bull; UMKM Chiessewby</div>'
        f'</div></div>'
    )


def brand_badge_svg(dark_mode: bool = False, label: str = "Tim A26-CS288") -> str:
    """Badge kompak merek untuk header sidebar."""
    pal = get_palette(dark_mode)
    return (
        f'<div style="display:inline-flex;align-items:center;gap:8px;'
        f'padding:6px 10px;border-radius:10px;background:{pal["badge_bg"]};'
        f'border:1px solid {pal["border"]};">'
        f'{icon_img_tag("layers", color=pal["primary"], size=16)}'
        f'<span style="font-size:0.78rem;font-weight:600;color:{pal["badge_text"]};">'
        f'KriyaTrack &middot; {label}</span></div>'
    )


def build_favicon_image(size: int = 64):
    """Memuat assets/favicon.png bila ada, atau membuat favicon Deep Forest Green via Pillow."""
    for fname in ("favicon.png", "kriyatrack_favicon.png", "icon.png"):
        fpath = Path("assets") / fname
        if fpath.is_file():
            return str(fpath)

    try:
        from PIL import Image, ImageDraw

        img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        radius = int(size * 0.24)
        draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=(23, 51, 36, 255))
        stroke = max(3, size // 12)
        draw.line([(size * 0.30, size * 0.24), (size * 0.30, size * 0.76)], fill=(236, 243, 239, 255), width=stroke)
        draw.line([(size * 0.30, size * 0.54), (size * 0.64, size * 0.24)], fill=(236, 243, 239, 255), width=stroke)
        draw.line([(size * 0.42, size * 0.44), (size * 0.70, size * 0.76)], fill=(236, 243, 239, 255), width=stroke)
        cx, cy, r = int(size * 0.70), int(size * 0.26), max(3, size // 12)
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(125, 166, 146, 255))
        return img
    except Exception:
        return None


def inject_kriyatrack_theme(dark_mode: bool = False, embed: bool = False) -> None:
    """Suntikkan CSS variabel Deep Forest Green yang mendukung switch Light <-> Dark secara penuh."""
    pal = get_palette(dark_mode)
    embed_css = ""
    if embed:
        embed_css = (
            '[data-testid="stHeader"], [data-testid="stToolbar"], footer { display: none !important; }'
            '.block-container { padding-top: 0.75rem !important; padding-bottom: 1rem !important; max-width: 100% !important; }'
        )

    css = f"""
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

:root {{
    --kt-primary: {pal["primary"]};
    --kt-logo: {pal["logo"]};
    --kt-secondary: {pal["secondary"]};
    --kt-accent: {pal["accent"]};
    --kt-bg: {pal["bg"]};
    --kt-sidebar: {pal["sidebar"]};
    --kt-surface: {pal["surface"]};
    --kt-surface-alt: {pal["surface_alt"]};
    --kt-text: {pal["text"]};
    --kt-muted: {pal["text_muted"]};
    --kt-border: {pal["border"]};
    --kt-shadow: {pal["shadow"]};
    --kt-badge-bg: {pal["badge_bg"]};
    --kt-badge-text: {pal["badge_text"]};
}}

html, body, [class*="css"], .stApp {{
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    color: var(--kt-text);
}}

[data-testid="stAppViewContainer"], .stApp {{
    background-color: var(--kt-bg) !important;
    color: var(--kt-text) !important;
}}

[data-testid="stHeader"] {{
    background-color: var(--kt-bg) !important;
}}

[data-testid="stSidebar"] {{
    background-color: var(--kt-sidebar) !important;
    border-right: 1px solid var(--kt-border) !important;
}}

[data-testid="stSidebar"] *, [data-testid="stAppViewContainer"] p,
[data-testid="stAppViewContainer"] span, [data-testid="stAppViewContainer"] label,
[data-testid="stAppViewContainer"] h1, [data-testid="stAppViewContainer"] h2,
[data-testid="stAppViewContainer"] h3, [data-testid="stAppViewContainer"] h4 {{
    color: var(--kt-text);
}}

.block-container {{
    padding-top: 1.4rem;
    padding-bottom: 2.2rem;
}}

/* Tabs */
[data-baseweb="tab-list"] {{
    gap: 8px;
    border-bottom: 1px solid var(--kt-border) !important;
    padding-bottom: 4px;
}}

button[data-baseweb="tab"] {{
    background-color: transparent !important;
    color: var(--kt-muted) !important;
    border-radius: 10px 10px 0 0 !important;
    padding: 9px 16px !important;
    font-weight: 600 !important;
    font-size: 0.90rem !important;
    border: none !important;
}}

button[data-baseweb="tab"]:hover {{
    background-color: var(--kt-surface-alt) !important;
    color: var(--kt-text) !important;
}}

button[data-baseweb="tab"][aria-selected="true"] {{
    background-color: var(--kt-surface) !important;
    color: var(--kt-primary) !important;
    border-bottom: 2px solid var(--kt-primary) !important;
}}

/* Tombol & kontrol */
.stButton > button, .stDownloadButton > button {{
    background-color: var(--kt-surface) !important;
    color: var(--kt-text) !important;
    border: 1px solid var(--kt-border) !important;
    border-radius: 10px !important;
    font-weight: 600 !important;
    transition: all 0.15s ease;
}}

.stButton > button:hover, .stDownloadButton > button:hover {{
    background-color: var(--kt-secondary) !important;
    color: #FFFFFF !important;
    border-color: var(--kt-secondary) !important;
}}

.stButton > button:hover span, .stDownloadButton > button:hover span {{
    color: #FFFFFF !important;
}}

/* Input / Select / Multiselect / File Uploader */
[data-baseweb="select"] > div,
[data-baseweb="input"] > div,
[data-testid="stFileUploaderDropzone"] {{
    background-color: var(--kt-surface) !important;
    border-color: var(--kt-border) !important;
    color: var(--kt-text) !important;
    border-radius: 10px !important;
}}

[data-baseweb="tag"] {{
    background-color: var(--kt-badge-bg) !important;
    color: var(--kt-badge-text) !important;
    border: 1px solid var(--kt-border) !important;
}}

[data-baseweb="tag"] span {{
    color: var(--kt-badge-text) !important;
}}

/* Dropdown menu popover */
[data-baseweb="popover"] ul, [data-baseweb="menu"] {{
    background-color: var(--kt-surface) !important;
    border: 1px solid var(--kt-border) !important;
}}

[data-baseweb="menu"] li {{
    color: var(--kt-text) !important;
}}

[data-baseweb="menu"] li:hover {{
    background-color: var(--kt-surface-alt) !important;
}}

/* Kartu kustom */
.kt-kpi-card {{
    background: var(--kt-surface);
    border: 1px solid var(--kt-border);
    border-radius: 14px;
    padding: 16px 18px;
    box-shadow: var(--kt-shadow);
    height: 100%;
    transition: transform 0.15s ease, border-color 0.15s ease;
}}

.kt-kpi-card:hover {{
    border-color: var(--kt-secondary);
    transform: translateY(-1px);
}}

.kt-kpi-top {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
}}

.kt-kpi-label {{
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--kt-muted);
    letter-spacing: 0.01em;
    text-transform: uppercase;
}}

.kt-kpi-icon-wrap {{
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: var(--kt-badge-bg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
}}

.kt-kpi-value {{
    font-size: 1.48rem;
    font-weight: 700;
    color: var(--kt-text);
    line-height: 1.2;
    letter-spacing: -0.02em;
}}

.kt-kpi-delta {{
    margin-top: 8px;
    display: inline-block;
    font-size: 0.75rem;
    font-weight: 600;
    padding: 3px 9px;
    border-radius: 999px;
}}

.kt-section-head {{
    display: flex;
    align-items: center;
    gap: 11px;
    margin: 14px 0 12px 0;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--kt-border);
}}

.kt-section-icon {{
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: var(--kt-badge-bg);
    border: 1px solid var(--kt-border);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}}

.kt-section-title {{
    font-size: 1.05rem;
    font-weight: 700;
    color: var(--kt-text);
    line-height: 1.2;
}}

.kt-section-sub {{
    font-size: 0.80rem;
    color: var(--kt-muted);
    margin-top: 2px;
}}

.kt-info-card {{
    background: var(--kt-surface);
    border: 1px solid var(--kt-border);
    border-radius: 14px;
    padding: 15px 16px;
    box-shadow: var(--kt-shadow);
    margin-bottom: 10px;
}}

.kt-banner {{
    display: flex;
    align-items: center;
    gap: 10px;
    background: var(--kt-surface-alt);
    border: 1px solid var(--kt-border);
    border-left: 4px solid var(--kt-secondary);
    border-radius: 10px;
    padding: 10px 14px;
    margin-bottom: 12px;
    font-size: 0.84rem;
    color: var(--kt-text);
}}

/* Alert / Expander / Dataframe container */
[data-testid="stExpander"] {{
    background: var(--kt-surface) !important;
    border: 1px solid var(--kt-border) !important;
    border-radius: 12px !important;
}}

[data-testid="stDataFrame"] {{
    border: 1px solid var(--kt-border);
    border-radius: 12px;
    overflow: hidden;
}}

{embed_css}
</style>
"""
    st.markdown(css, unsafe_allow_html=True)


def render_section_header(
    title: str,
    subtitle: str = "",
    icon_name: str = "layers",
    dark_mode: bool = False,
) -> None:
    pal = get_palette(dark_mode)
    icon_html = icon_img_tag(icon_name, color=pal["primary"], size=18)
    sub_html = f'<div class="kt-section-sub">{subtitle}</div>' if subtitle else ""
    html = (
        f'<div class="kt-section-head">'
        f'<div class="kt-section-icon">{icon_html}</div>'
        f'<div><div class="kt-section-title">{title}</div>{sub_html}</div>'
        f'</div>'
    )
    st.markdown(html, unsafe_allow_html=True)


def render_kpi_card(
    label: str,
    value: str,
    delta: str = "",
    icon_name: str = "trending_up",
    dark_mode: bool = False,
    delta_positive: bool = True,
) -> None:
    pal = get_palette(dark_mode)
    icon_html = icon_img_tag(icon_name, color=pal["primary"], size=18)
    if delta:
        d_bg = pal["success_bg"] if delta_positive else pal["warning_bg"]
        d_fg = pal["success"] if delta_positive else pal["warning"]
        delta_html = f'<span class="kt-kpi-delta" style="background:{d_bg};color:{d_fg};">{delta}</span>'
    else:
        delta_html = ""
    html = (
        f'<div class="kt-kpi-card">'
        f'<div class="kt-kpi-top">'
        f'<span class="kt-kpi-label">{label}</span>'
        f'<span class="kt-kpi-icon-wrap">{icon_html}</span>'
        f'</div>'
        f'<div class="kt-kpi-value">{value}</div>'
        f'{delta_html}'
        f'</div>'
    )
    st.markdown(html, unsafe_allow_html=True)


def render_banner(text: str, icon_name: str = "database", dark_mode: bool = False) -> None:
    pal = get_palette(dark_mode)
    icon_html = icon_img_tag(icon_name, color=pal["primary"], size=18)
    st.markdown(f'<div class="kt-banner">{icon_html}<span>{text}</span></div>', unsafe_allow_html=True)