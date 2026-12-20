"""KriyaTrack — Dashboard Analitik UMKM Chiessewby (Tim A26-CS288, Asah 2026)."""

from __future__ import annotations

import ast
from collections import Counter
import html
import io
from itertools import combinations
import json
import math
from pathlib import Path
import re

import pandas as pd
import plotly.graph_objects as go
from plotly.subplots import make_subplots
import streamlit as st

from icons import (
    brand_badge_svg,
    brand_logo_svg,
    build_favicon_image,
    get_palette,
    icon_img_tag,
    inject_kriyatrack_theme,
    render_banner,
    render_kpi_card,
    render_section_header,
)
from utils.wrangling import (
    compute_association_rules,
    compute_cart_personas,
    compute_forecast_6m,
    compute_pareto_table,
    detect_col,
    generate_demo_dataset,
    read_tabular_file,
    standardize_dataframe,
    try_load_local_dataset,
    try_load_local_forecast,
    try_load_local_rules,
)


# ---------------------------------------------------------------------------
# 1. Konfigurasi Halaman, State Tema & Label Produk, serta CSS Responsif
# ---------------------------------------------------------------------------
def is_embed_mode() -> bool:
    return str(st.query_params.get("embed", "false")).lower() == "true"


def init_theme_state() -> bool:
    if "dark_mode" not in st.session_state:
        theme_param = str(st.query_params.get("theme", "")).lower()
        st.session_state["dark_mode"] = theme_param == "dark"
    if "dark_mode_toggle" not in st.session_state:
        st.session_state["dark_mode_toggle"] = bool(st.session_state["dark_mode"])
    return bool(st.session_state["dark_mode"])


def init_label_mode_state() -> bool:
    """Default True = tampilkan Nama Produk langsung (bukan kode SKU Induk)."""
    if "show_product_name" not in st.session_state:
        label_param = str(st.query_params.get("label", "")).lower()
        st.session_state["show_product_name"] = label_param != "sku"
    if "show_product_name_toggle" not in st.session_state:
        st.session_state["show_product_name_toggle"] = bool(st.session_state["show_product_name"])
    return bool(st.session_state["show_product_name"])


def _on_sidebar_toggle_change() -> None:
    st.session_state["dark_mode"] = bool(st.session_state.get("dark_mode_toggle", False))


def _flip_theme() -> None:
    new_val = not bool(st.session_state.get("dark_mode", False))
    st.session_state["dark_mode"] = new_val
    st.session_state["dark_mode_toggle"] = new_val


def _on_label_toggle_change() -> None:
    st.session_state["show_product_name"] = bool(st.session_state.get("show_product_name_toggle", True))


def _flip_label_mode() -> None:
    new_val = not bool(st.session_state.get("show_product_name", True))
    st.session_state["show_product_name"] = new_val
    st.session_state["show_product_name_toggle"] = new_val


def mark_layout_row(marker_class: str) -> None:
    """Penanda DOM tak terlihat (0 tinggi) untuk target grid responsif via CSS :has()."""
    st.markdown(f'<span class="kt-marker {marker_class}" aria-hidden="true"></span>', unsafe_allow_html=True)


def inject_ui_overrides(dark_mode: bool, embed: bool) -> None:
    """Override CSS agar responsif di semua perangkat/rasio, bebas dimming, dan kontras tinggi."""
    pal = get_palette(dark_mode)
    if dark_mode:
        canvas_bg = "#0A1410"
        sidebar_bg = "#102019"
        dropzone_bg = "#14271F"
        input_bg = "#13261E"
        popover_bg = "#13261E"
        option_hover = "#1F4434"
        btn_bg = "#1F4D3A"
        btn_bg_hover = "#2A664D"
        btn_text = "#ECFDF5"
        sec_btn_bg = "#14271F"
        sec_btn_bg_hover = "#1E3A2E"
        sec_btn_text = "#ECFDF5"
        chart_title = "#ECFDF5"
        chart_text = "#C3D6CC"
        nav_active = "#56B88A"
        nav_inactive = "#9CB2A7"
        border_line = "rgba(148, 210, 178, 0.22)"
        sidebar_shadow = "4px 0 18px rgba(0, 0, 0, 0.30)"
        alert_info_bg = "#122820"
        alert_info_border = "#3E9B72"
        alert_warn_bg = "#2B2210"
        alert_warn_border = "#D99A2B"
        alert_err_bg = "#2D1619"
        alert_err_border = "#D9535F"
        alert_ok_bg = "#122B1E"
        alert_ok_border = "#56B88A"
        alert_text = "#ECFDF5"
        code_bg = "rgba(86, 184, 138, 0.16)"
        badge_bg = "rgba(86, 184, 138, 0.16)"
    else:
        canvas_bg = "#F3F7F4"
        sidebar_bg = "#FFFFFF"
        dropzone_bg = "#F6FAF7"
        input_bg = "#FFFFFF"
        popover_bg = "#FFFFFF"
        option_hover = "#E6F1EB"
        btn_bg = "#173324"
        btn_bg_hover = "#234C36"
        btn_text = "#FFFFFF"
        sec_btn_bg = "#FFFFFF"
        sec_btn_bg_hover = "#E9F2ED"
        sec_btn_text = "#173324"
        chart_title = "#122B1E"
        chart_text = "#3C5549"
        nav_active = "#173324"
        nav_inactive = "#526B5F"
        border_line = "rgba(23, 51, 36, 0.16)"
        sidebar_shadow = "2px 0 12px rgba(15, 41, 30, 0.06)"
        alert_info_bg = "#EAF4EE"
        alert_info_border = "#2E7D5B"
        alert_warn_bg = "#FEF6E6"
        alert_warn_border = "#D97706"
        alert_err_bg = "#FDECEC"
        alert_err_border = "#DC2626"
        alert_ok_bg = "#E7F6EE"
        alert_ok_border = "#1E7E50"
        alert_text = "#122B1E"
        code_bg = "rgba(23, 51, 36, 0.08)"
        badge_bg = "rgba(23, 51, 36, 0.08)"

    top_pad = "clamp(0.75rem, 2vw, 1.25rem)" if embed else "clamp(3.3rem, 5vh, 3.85rem)"
    side_pad = "clamp(0.75rem, 2.2vw, 2.2rem)"
    max_content_w = "100%" if embed else "1560px"

    st.markdown(
        f"""
        <style>
        /* 0. Container Query & fluida lintas rasio (Desktop, Ultrawide, Tablet, Mobile, Embed) */
        *, *::before, *::after {{
            box-sizing: border-box;
        }}
        html,
        body,
        .stApp,
        [data-testid="stAppViewContainer"],
        [data-testid="stMain"] {{
            overflow-x: clip !important;
            max-width: 100% !important;
        }}

        /* 1. Ruang aman header atas agar logo K & tombol kontrol tidak terpotong */
        [data-testid="stDecoration"] {{
            display: none !important;
        }}
        header[data-testid="stHeader"] {{
            background: transparent !important;
            height: 3rem !important;
            z-index: 999 !important;
        }}
        [data-testid="stMainBlockContainer"],
        .main .block-container,
        .block-container {{
            padding-top: {top_pad} !important;
            padding-bottom: clamp(1.5rem, 3vw, 2.5rem) !important;
            padding-left: {side_pad} !important;
            padding-right: {side_pad} !important;
            margin-top: 0 !important;
            margin-left: auto !important;
            margin-right: auto !important;
            width: 100% !important;
            max-width: {max_content_w} !important;
            container-type: inline-size;
            container-name: kt-main;
        }}
        [data-testid="stExpandSidebarButton"],
        [data-testid="collapsedControl"],
        [data-testid="stSidebarCollapseButton"] button {{
            color: {pal["text"]} !important;
        }}
        [data-testid="stExpandSidebarButton"] svg,
        [data-testid="collapsedControl"] svg,
        [data-testid="stSidebarCollapseButton"] svg {{
            color: {pal["text"]} !important;
            fill: currentColor !important;
        }}

        /* Sembunyikan penanda layout tak terlihat tanpa menambah jarak vertikal */
        [data-testid="stElementContainer"]:has(.kt-marker),
        div[data-testid="element-container"]:has(.kt-marker) {{
            display: none !important;
            margin: 0 !important;
            padding: 0 !important;
            height: 0 !important;
        }}

        /* 2. Matikan efek meredup (stale dimming) & flash saat ganti tema/label */
        html,
        body,
        .stApp,
        [data-testid="stAppViewContainer"],
        [data-testid="stMain"],
        .main,
        [data-testid="stAppViewBlockContainer"] {{
            background-color: {canvas_bg} !important;
            color: {pal["text"]} !important;
            transition: none !important;
        }}
        [data-stale="true"],
        .stApp [data-stale="true"],
        div[data-testid="stElementContainer"][data-stale="true"],
        div[data-testid="stVerticalBlock"][data-stale="true"],
        [data-testid="stAppViewContainer"] [data-stale="true"],
        [data-testid="stPlotlyChart"][data-stale="true"],
        [data-testid="stDataFrame"][data-stale="true"] {{
            opacity: 1 !important;
            filter: none !important;
            transition: none !important;
        }}

        /* 3. Pisahkan sidebar dari background utama & aman di layar sentuh sempit */
        section[data-testid="stSidebar"] {{
            background-color: {sidebar_bg} !important;
            border-right: 1px solid {border_line} !important;
            box-shadow: {sidebar_shadow} !important;
            transition: none !important;
        }}
        section[data-testid="stSidebar"] > div:first-child,
        [data-testid="stSidebarContent"] {{
            background-color: {sidebar_bg} !important;
        }}
        section[data-testid="stSidebar"] [data-testid="stWidgetLabel"] p,
        section[data-testid="stSidebar"] [data-testid="stFileUploader"] label p {{
            color: {pal["text"]} !important;
            font-weight: 600 !important;
        }}

        /* Hilangkan border kotak kaku di sekitar st.toggle sidebar */
        section[data-testid="stSidebar"] [data-testid="stToggle"],
        section[data-testid="stSidebar"] [data-testid="stToggle"] > label,
        section[data-testid="stSidebar"] [data-testid="stToggle"] label[data-baseweb="checkbox"],
        section[data-testid="stSidebar"] label[data-baseweb="checkbox"] {{
            border: none !important;
            background: transparent !important;
            box-shadow: none !important;
            padding-left: 0 !important;
            padding-right: 0 !important;
        }}
        section[data-testid="stSidebar"] [data-testid="stToggle"] p {{
            color: {pal["text"]} !important;
        }}

        /* Tombol Upload di file uploader kontras tinggi & teks ekstensi tidak terpotong */
        [data-testid="stFileUploaderDropzone"] {{
            background-color: {dropzone_bg} !important;
            border: 1px dashed {border_line} !important;
            border-radius: 10px !important;
        }}
        .stApp [data-testid="stFileUploaderDropzone"] button,
        .stApp [data-testid="stFileUploaderDropzone"] [data-testid^="stBaseButton"] {{
            background-color: {btn_bg} !important;
            color: {btn_text} !important;
            border: 1px solid {border_line} !important;
            font-weight: 600 !important;
            box-shadow: none !important;
        }}
        .stApp [data-testid="stFileUploaderDropzone"] button:hover,
        .stApp [data-testid="stFileUploaderDropzone"] [data-testid^="stBaseButton"]:hover {{
            background-color: {btn_bg_hover} !important;
            color: {btn_text} !important;
        }}
        .stApp [data-testid="stFileUploaderDropzone"] button *,
        .stApp [data-testid="stFileUploaderDropzone"] button [data-testid="stMarkdownContainer"] p,
        .stApp [data-testid="stFileUploaderDropzone"] button span,
        .stApp [data-testid="stFileUploaderDropzone"] button div,
        .stApp [data-testid="stFileUploaderDropzone"] button p {{
            color: {btn_text} !important;
        }}
        .stApp [data-testid="stFileUploaderDropzone"] button svg {{
            color: {btn_text} !important;
            fill: {btn_text} !important;
        }}
        .stApp [data-testid="stFileUploaderDropzone"] button svg[fill="none"] {{
            fill: none !important;
            stroke: {btn_text} !important;
        }}
        [data-testid="stFileUploaderDropzoneInstructions"] small,
        [data-testid="stFileUploaderDropzone"] small,
        [data-testid="stFileUploaderDropzoneInstructions"] span {{
            color: {pal["text_muted"]} !important;
            white-space: normal !important;
            word-break: break-word !important;
            overflow-wrap: anywhere !important;
            text-overflow: clip !important;
            overflow: visible !important;
            line-height: 1.35 !important;
        }}

        /* 4. FIX tombol download & tombol biasa agar teks p/span/div/svg selalu kontras */
        .stApp [data-testid="stDownloadButton"] button,
        .stApp [data-testid="stDownloadButton"] a {{
            background-color: {btn_bg} !important;
            color: {btn_text} !important;
            border: 1px solid {border_line} !important;
            border-radius: 8px !important;
            font-weight: 600 !important;
            max-width: 100% !important;
            white-space: normal !important;
        }}
        .stApp [data-testid="stDownloadButton"] button:hover,
        .stApp [data-testid="stDownloadButton"] button:focus,
        .stApp [data-testid="stDownloadButton"] button:active,
        .stApp [data-testid="stDownloadButton"] a:hover {{
            background-color: {btn_bg_hover} !important;
            color: {btn_text} !important;
        }}
        .stApp [data-testid="stDownloadButton"] button *,
        .stApp [data-testid="stDownloadButton"] button [data-testid="stMarkdownContainer"] p,
        .stApp [data-testid="stDownloadButton"] button span,
        .stApp [data-testid="stDownloadButton"] button div,
        .stApp [data-testid="stDownloadButton"] button p,
        .stApp [data-testid="stDownloadButton"] a *,
        .stApp [data-testid="stDownloadButton"] a p {{
            color: {btn_text} !important;
        }}
        .stApp [data-testid="stDownloadButton"] button svg,
        .stApp [data-testid="stDownloadButton"] a svg {{
            color: {btn_text} !important;
            fill: {btn_text} !important;
        }}
        .stApp [data-testid="stDownloadButton"] button svg[fill="none"],
        .stApp [data-testid="stDownloadButton"] a svg[fill="none"] {{
            fill: none !important;
            stroke: {btn_text} !important;
        }}

        .stApp [data-testid="stMain"] [data-testid="stButton"] button {{
            background-color: {sec_btn_bg} !important;
            color: {sec_btn_text} !important;
            border: 1px solid {border_line} !important;
            border-radius: 8px !important;
            font-weight: 600 !important;
            min-height: 40px !important;
            padding: 0.35rem 0.75rem !important;
            white-space: nowrap !important;
        }}
        .stApp [data-testid="stMain"] [data-testid="stButton"] button:hover,
        .stApp [data-testid="stMain"] [data-testid="stButton"] button:focus,
        .stApp [data-testid="stMain"] [data-testid="stButton"] button:active {{
            background-color: {sec_btn_bg_hover} !important;
            color: {sec_btn_text} !important;
        }}
        .stApp [data-testid="stMain"] [data-testid="stButton"] button *,
        .stApp [data-testid="stMain"] [data-testid="stButton"] button [data-testid="stMarkdownContainer"] p,
        .stApp [data-testid="stMain"] [data-testid="stButton"] button span,
        .stApp [data-testid="stMain"] [data-testid="stButton"] button div,
        .stApp [data-testid="stMain"] [data-testid="stButton"] button p {{
            color: {sec_btn_text} !important;
            font-size: 0.84rem !important;
        }}

        /* 5. FIX kotak st.info / st.warning / st.error / st.success di kedua tema */
        .stApp [data-testid="stAlertContainer"],
        .stApp [data-testid="stNotification"],
        .stApp div[data-baseweb="notification"],
        .stApp div[role="alert"] {{
            background-color: {alert_info_bg} !important;
            border: 1px solid {alert_info_border} !important;
            border-left: 4px solid {alert_info_border} !important;
            border-radius: 10px !important;
            color: {alert_text} !important;
        }}
        .stApp [data-testid="stAlertContainer"]:has([data-testid="stAlertContentWarning"]),
        .stApp div[data-baseweb="notification"]:has([data-testid="stAlertContentWarning"]),
        .stApp div[role="alert"]:has([data-testid="stAlertContentWarning"]) {{
            background-color: {alert_warn_bg} !important;
            border-color: {alert_warn_border} !important;
            border-left-color: {alert_warn_border} !important;
        }}
        .stApp [data-testid="stAlertContainer"]:has([data-testid="stAlertContentError"]),
        .stApp div[data-baseweb="notification"]:has([data-testid="stAlertContentError"]),
        .stApp div[role="alert"]:has([data-testid="stAlertContentError"]) {{
            background-color: {alert_err_bg} !important;
            border-color: {alert_err_border} !important;
            border-left-color: {alert_err_border} !important;
        }}
        .stApp [data-testid="stAlertContainer"]:has([data-testid="stAlertContentSuccess"]),
        .stApp div[data-baseweb="notification"]:has([data-testid="stAlertContentSuccess"]),
        .stApp div[role="alert"]:has([data-testid="stAlertContentSuccess"]) {{
            background-color: {alert_ok_bg} !important;
            border-color: {alert_ok_border} !important;
            border-left-color: {alert_ok_border} !important;
        }}
        .stApp [data-testid="stAlertContainer"] *,
        .stApp [data-testid="stAlert"] [data-testid="stMarkdownContainer"] p,
        .stApp [data-testid="stNotification"] *,
        .stApp div[data-baseweb="notification"] *,
        .stApp div[role="alert"] * {{
            color: {alert_text} !important;
            overflow-wrap: anywhere !important;
        }}
        .stApp [data-testid="stAlertContainer"] svg,
        .stApp [data-testid="stNotification"] svg,
        .stApp div[data-baseweb="notification"] svg,
        .stApp div[role="alert"] svg {{
            color: {alert_text} !important;
            fill: {alert_text} !important;
        }}
        .stApp [data-testid="stAlertContainer"] svg[fill="none"],
        .stApp div[role="alert"] svg[fill="none"] {{
            fill: none !important;
            stroke: {alert_text} !important;
        }}
        .stApp [data-testid="stAlertContainer"] code,
        .stApp div[role="alert"] code {{
            background-color: {code_bg} !important;
            color: {alert_text} !important;
            border-radius: 4px !important;
            padding: 1px 5px !important;
            word-break: break-word !important;
        }}

        /* 6. FIX selectbox, multiselect, & dropdown popover */
        div[data-baseweb="select"] > div {{
            background-color: {input_bg} !important;
            border: 1px solid {border_line} !important;
            color: {pal["text"]} !important;
            border-radius: 8px !important;
        }}
        div[data-baseweb="select"] div,
        div[data-baseweb="select"] span,
        div[data-baseweb="select"] input {{
            color: {pal["text"]} !important;
            -webkit-text-fill-color: {pal["text"]} !important;
            caret-color: {pal["text"]} !important;
        }}
        div[data-baseweb="select"] svg {{
            color: {pal["text"]} !important;
            fill: {pal["text"]} !important;
        }}
        div[data-baseweb="select"] svg[fill="none"] {{
            fill: none !important;
            stroke: {pal["text"]} !important;
        }}
        div[data-baseweb="select"] [data-baseweb="tag"] {{
            background-color: {btn_bg} !important;
            border-radius: 6px !important;
        }}
        div[data-baseweb="select"] [data-baseweb="tag"] span,
        div[data-baseweb="select"] [data-baseweb="tag"] svg {{
            color: {btn_text} !important;
            fill: {btn_text} !important;
            -webkit-text-fill-color: {btn_text} !important;
        }}
        div[data-baseweb="select"] [data-baseweb="tag"] svg[fill="none"] {{
            fill: none !important;
            stroke: {btn_text} !important;
        }}
        div[data-baseweb="popover"],
        div[data-baseweb="popover"] > div,
        div[data-baseweb="menu"],
        ul[role="listbox"] {{
            background-color: {popover_bg} !important;
            color: {pal["text"]} !important;
            border-color: {border_line} !important;
        }}
        ul[role="listbox"] li[role="option"],
        div[data-baseweb="menu"] li[role="option"] {{
            background-color: {popover_bg} !important;
            color: {pal["text"]} !important;
        }}
        ul[role="listbox"] li[role="option"] *,
        div[data-baseweb="menu"] li[role="option"] * {{
            color: {pal["text"]} !important;
        }}
        ul[role="listbox"] li[role="option"]:hover,
        ul[role="listbox"] li[role="option"][aria-selected="true"],
        div[data-baseweb="menu"] li[role="option"]:hover {{
            background-color: {option_hover} !important;
            color: {pal["text"]} !important;
        }}

        /* 7. Label widget, slider, caption, kartu info, chip badge, & fluida SVG / tabel */
        .stApp [data-testid="stMain"] [data-testid="stWidgetLabel"] p,
        .stApp [data-testid="stThumbValue"],
        .stApp [data-testid="stTickBarMin"],
        .stApp [data-testid="stTickBarMax"] {{
            color: {pal["text"]} !important;
        }}
        .stApp [data-testid="stCaptionContainer"],
        .stApp [data-testid="stCaptionContainer"] p {{
            color: {pal["text_muted"]} !important;
            line-height: 1.45 !important;
        }}
        .kt-info-card {{
            background-color: {pal["surface"]};
            border: 1px solid {border_line};
            border-radius: 10px;
            color: {pal["text"]} !important;
            max-width: 100% !important;
            overflow-wrap: anywhere !important;
        }}
        .kt-chip {{
            display: inline-block;
            padding: 2px 8px;
            border-radius: 999px;
            background: {badge_bg};
            border: 1px solid {border_line};
            color: {pal["text"]};
            font-size: 0.72rem;
            font-weight: 600;
            white-space: nowrap;
        }}
        .kt-brand-wrap {{
            display: flex;
            align-items: center;
            max-width: 100%;
        }}
        .kt-brand-wrap svg {{
            max-width: 100% !important;
            height: auto !important;
            max-height: 38px !important;
        }}
        [data-testid="stPlotlyChart"],
        [data-testid="stPlotlyChart"] > div,
        .js-plotly-plot,
        .plot-container,
        .svg-container {{
            max-width: 100% !important;
        }}
        [data-testid="stDataFrame"] {{
            max-width: 100% !important;
            -webkit-overflow-scrolling: touch !important;
        }}

        /* 8. Navigasi tab tunggal (khusus Navigasi Dashboard, tidak mengenai radio simulator) */
        [data-testid="stMain"] div[role="radiogroup"][aria-label="Navigasi Dashboard"] {{
            display: flex !important;
            flex-direction: row !important;
            flex-wrap: nowrap !important;
            width: 100% !important;
            gap: 4px clamp(14px, 2vw, 24px) !important;
            border-bottom: 1px solid {border_line} !important;
            padding-bottom: 0 !important;
            margin-bottom: 14px !important;
            background: transparent !important;
            overflow-x: auto !important;
            overflow-y: hidden !important;
            -webkit-overflow-scrolling: touch !important;
            scrollbar-width: none !important;
        }}
        [data-testid="stMain"] div[role="radiogroup"][aria-label="Navigasi Dashboard"]::-webkit-scrollbar {{
            display: none !important;
        }}
        [data-testid="stMain"] div[role="radiogroup"][aria-label="Navigasi Dashboard"] label[data-baseweb="radio"] {{
            background: transparent !important;
            border: none !important;
            border-bottom: 2.5px solid transparent !important;
            border-radius: 0 !important;
            padding: 9px 4px 10px 4px !important;
            margin: 0 !important;
            cursor: pointer !important;
            box-shadow: none !important;
            outline: none !important;
            flex: 0 0 auto !important;
        }}
        [data-testid="stMain"] div[role="radiogroup"][aria-label="Navigasi Dashboard"] label[data-baseweb="radio"] > div:first-of-type {{
            display: none !important;
        }}
        [data-testid="stMain"] div[role="radiogroup"][aria-label="Navigasi Dashboard"] label[data-baseweb="radio"] input[type="radio"] {{
            position: absolute !important;
            width: 0 !important;
            height: 0 !important;
            opacity: 0 !important;
            margin: 0 !important;
        }}
        [data-testid="stMain"] div[role="radiogroup"][aria-label="Navigasi Dashboard"] label[data-baseweb="radio"] p {{
            color: {nav_inactive} !important;
            font-size: clamp(0.80rem, 1.05vw, 0.89rem) !important;
            font-weight: 500 !important;
            margin: 0 !important;
            white-space: nowrap !important;
        }}
        [data-testid="stMain"] div[role="radiogroup"][aria-label="Navigasi Dashboard"] label[data-baseweb="radio"]:hover p {{
            color: {pal["text"]} !important;
        }}
        [data-testid="stMain"] div[role="radiogroup"][aria-label="Navigasi Dashboard"] label[data-baseweb="radio"]:has(input:checked) {{
            background: transparent !important;
            border-bottom: 2.5px solid {nav_active} !important;
        }}
        [data-testid="stMain"] div[role="radiogroup"][aria-label="Navigasi Dashboard"] label[data-baseweb="radio"]:has(input:checked) p {{
            color: {pal["text"]} !important;
            font-weight: 700 !important;
        }}

        /* Radio Mode Simulator agar tetap rapi dan kontras di kedua tema */
        [data-testid="stMain"] div[role="radiogroup"][aria-label="Mode Simulator Rekomendasi"] label[data-baseweb="radio"] p {{
            color: {pal["text"]} !important;
            font-size: 0.84rem !important;
        }}

        /* 9. Fallback kontras tinggi untuk judul & label grafik Plotly */
        .js-plotly-plot .gtitle {{
            fill: {chart_title} !important;
        }}
        .js-plotly-plot .xtitle,
        .js-plotly-plot .ytitle,
        .js-plotly-plot .y2title,
        .js-plotly-plot .legendtext {{
            fill: {chart_text} !important;
        }}

        /* 10. Grid Responsif Berbasis Lebar Konten Aktual (Container Query kt-main) */
        div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) {{
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) auto auto !important;
            align-items: center !important;
            gap: 10px 10px !important;
        }}
        div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) > [data-testid="stColumn"],
        div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) > [data-testid="column"] {{
            width: 100% !important;
            min-width: 0 !important;
            flex: none !important;
        }}
        div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) > :nth-child(2) {{
            min-width: 148px !important;
        }}
        div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) > :nth-child(3) {{
            min-width: 122px !important;
        }}

        div[data-testid="stHorizontalBlock"]:has(.kt-kpi-row) {{
            display: grid !important;
            grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
            gap: 12px !important;
        }}
        div[data-testid="stHorizontalBlock"]:has(.kt-kpi-row) > [data-testid="stColumn"],
        div[data-testid="stHorizontalBlock"]:has(.kt-kpi-row) > [data-testid="column"] {{
            width: 100% !important;
            min-width: 0 !important;
            flex: none !important;
        }}

        div[data-testid="stHorizontalBlock"]:has(.kt-kpi-3-row) {{
            display: grid !important;
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            gap: 12px !important;
        }}
        div[data-testid="stHorizontalBlock"]:has(.kt-kpi-3-row) > [data-testid="stColumn"],
        div[data-testid="stHorizontalBlock"]:has(.kt-kpi-3-row) > [data-testid="column"] {{
            width: 100% !important;
            min-width: 0 !important;
            flex: none !important;
        }}

        /* Tablet / Laptop split-screen / Sidebar terbuka (konten <= 980px) */
        @container kt-main (max-width: 980px) {{
            div[data-testid="stHorizontalBlock"]:has(.kt-kpi-row) {{
                grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair-wide) {{
                display: grid !important;
                grid-template-columns: minmax(0, 1fr) !important;
                gap: 14px !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair-wide) > [data-testid="stColumn"],
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair-wide) > [data-testid="column"] {{
                width: 100% !important;
                min-width: 0 !important;
                flex: none !important;
            }}
        }}

        /* Tablet potret / Layar sedang (konten <= 860px) -> tumpuk pasangan grafik */
        @container kt-main (max-width: 860px) {{
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair) {{
                display: grid !important;
                grid-template-columns: minmax(0, 1fr) !important;
                gap: 14px !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair) > [data-testid="stColumn"],
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair) > [data-testid="column"] {{
                width: 100% !important;
                min-width: 0 !important;
                flex: none !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-kpi-3-row) {{
                grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-kpi-3-row) > :nth-child(3) {{
                grid-column: 1 / -1 !important;
            }}
        }}

        /* Header dengan 2 tombol switch turun rapi menjadi baris tombol di bawah logo */
        @container kt-main (max-width: 680px) {{
            div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) {{
                grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                gap: 8px 10px !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) > :nth-child(1) {{
                grid-column: 1 / -1 !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) > :nth-child(2),
            div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) > :nth-child(3) {{
                min-width: 0 !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-ctrl-row) {{
                display: grid !important;
                grid-template-columns: minmax(0, 1fr) !important;
                gap: 8px !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-ctrl-row) > [data-testid="stColumn"],
            div[data-testid="stHorizontalBlock"]:has(.kt-ctrl-row) > [data-testid="column"] {{
                width: 100% !important;
                min-width: 0 !important;
                flex: none !important;
            }}
        }}

        /* Smartphone potret / Embed iframe sempit (konten <= 520px) */
        @container kt-main (max-width: 520px) {{
            div[data-testid="stHorizontalBlock"]:has(.kt-kpi-row),
            div[data-testid="stHorizontalBlock"]:has(.kt-kpi-3-row) {{
                grid-template-columns: minmax(0, 1fr) !important;
                gap: 10px !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-kpi-3-row) > :nth-child(3) {{
                grid-column: auto !important;
            }}
            .js-plotly-plot .gtitle {{
                font-size: 12.5px !important;
            }}
        }}

        /* Smartphone ekstra sempit (konten <= 380px) -> kedua tombol header ditumpuk rapi */
        @container kt-main (max-width: 380px) {{
            div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) {{
                grid-template-columns: minmax(0, 1fr) !important;
                gap: 8px !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-hdr-row) > :nth-child(1) {{
                grid-column: auto !important;
            }}
        }}

        /* 11. Media Query pelengkap untuk sidebar mobile, rasio pendek landscape, & browser lama */
        @media (max-width: 768px) {{
            section[data-testid="stSidebar"] {{
                max-width: 86vw !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair),
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair-wide),
            div[data-testid="stHorizontalBlock"]:has(.kt-ctrl-row) {{
                display: grid !important;
                grid-template-columns: minmax(0, 1fr) !important;
                gap: 14px !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair) > [data-testid="stColumn"],
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair) > [data-testid="column"],
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair-wide) > [data-testid="stColumn"],
            div[data-testid="stHorizontalBlock"]:has(.kt-chart-pair-wide) > [data-testid="column"],
            div[data-testid="stHorizontalBlock"]:has(.kt-ctrl-row) > [data-testid="stColumn"],
            div[data-testid="stHorizontalBlock"]:has(.kt-ctrl-row) > [data-testid="column"] {{
                width: 100% !important;
                min-width: 0 !important;
                flex: none !important;
            }}
        }}
        @media (max-width: 520px) {{
            div[data-testid="stHorizontalBlock"]:has(.kt-kpi-row),
            div[data-testid="stHorizontalBlock"]:has(.kt-kpi-3-row) {{
                grid-template-columns: minmax(0, 1fr) !important;
            }}
            div[data-testid="stHorizontalBlock"]:has(.kt-kpi-3-row) > :nth-child(3) {{
                grid-column: auto !important;
            }}
        }}
        @media (max-height: 700px) and (orientation: landscape) {{
            [data-testid="stMainBlockContainer"],
            .main .block-container,
            .block-container {{
                padding-top: {"0.65rem" if embed else "2.85rem"} !important;
                padding-bottom: 1.25rem !important;
            }}
        }}
        </style>
        """,
        unsafe_allow_html=True,
    )


def setup_page(page_title: str = "KriyaTrack — Dashboard UMKM Chiessewby") -> tuple[bool, bool, bool]:
    """Inisialisasi page_config sebelum elemen Streamlit lain, lalu suntikkan tema aktif."""
    embed = is_embed_mode()
    favicon = build_favicon_image()

    st.set_page_config(
        page_title=page_title,
        page_icon=favicon if favicon is not None else "K",
        layout="wide",
        initial_sidebar_state="collapsed" if embed else "expanded",
    )

    dark_mode = init_theme_state()
    show_product_name = init_label_mode_state()
    inject_kriyatrack_theme(dark_mode=dark_mode, embed=embed)
    inject_ui_overrides(dark_mode=dark_mode, embed=embed)
    return dark_mode, embed, show_product_name


# ---------------------------------------------------------------------------
# 2. Helper Formatting, Deteksi Kolom Fleksibel, Mapping Produk & Rekomendasi
# ---------------------------------------------------------------------------
PERSONA_LABEL_MAP: dict[str, str] = {
    "Essential Single Buyer (1 SKU Reguler)": "Pembeli Satuan Reguler (1 Produk Harga Standar)",
    "Single Hero Buyer (1 SKU Premium)": "Pembeli Satuan Premium (1 Produk Harga Tinggi)",
    "Essential Single Buyer": "Pembeli Satuan Reguler",
    "Single Hero Buyer": "Pembeli Satuan Premium",
}


def friendly_persona_name(raw_name: object) -> str:
    """Terjemahkan nama persona keranjang ke bahasa bisnis yang mudah dipahami stakeholder."""
    name = str(raw_name).strip()
    return PERSONA_LABEL_MAP.get(name, name)


def fmt_int(value: int | float) -> str:
    return f"{int(round(float(value))):,}".replace(",", ".")


def fmt_rupiah(value: float) -> str:
    return f"Rp {value:,.0f}".replace(",", ".")


def fmt_rupiah_short(value: float) -> str:
    """Singkatan rupiah ramah stakeholder Indonesia (jt = juta, M = miliar)."""
    abs_val = abs(value)
    if abs_val >= 1_000_000_000:
        return f"{value / 1_000_000_000:.1f}".replace(".", ",") + " M"
    if abs_val >= 1_000_000:
        return f"{value / 1_000_000:.1f}".replace(".", ",") + " jt"
    if abs_val >= 1_000:
        return f"{value / 1_000:.0f} rb"
    return f"{value:,.0f}".replace(",", ".")


def _safe_num(series: pd.Series, allow_thousands_dot: bool = True) -> pd.Series:
    """Konversi angka aman dari numerik, persen ('12,5%'), US ('47,000'), maupun Rupiah ('Rp 47.000,-')."""
    if pd.api.types.is_numeric_dtype(series) and not pd.api.types.is_bool_dtype(series):
        return pd.to_numeric(series, errors="coerce").astype(float)

    def _parse(val: object) -> float:
        if val is None or (isinstance(val, float) and pd.isna(val)):
            return float("nan")
        try:
            if pd.isna(val):
                return float("nan")
        except (TypeError, ValueError):
            pass
        raw = str(val).strip()
        if not raw or raw.lower() in {"nan", "none", "null", "-"}:
            return float("nan")
        has_currency = bool(re.search(r"(?i)(rp|idr)", raw))
        s = re.sub(r"(?i)(rp|idr|%|\s)", "", raw)
        s = re.sub(r",-$", "", s)
        try:
            if re.fullmatch(r"-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?", s):
                return float(s.replace(",", ""))
            if (allow_thousands_dot or has_currency) and re.fullmatch(r"-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?", s):
                return float(s.replace(".", "").replace(",", "."))
            if "," in s and "." not in s:
                return float(s.replace(",", "."))
            return float(s)
        except ValueError:
            return float("nan")

    return series.apply(_parse).astype(float)


def _safe_bool(series: pd.Series) -> pd.Series:
    """Konversi boolean aman agar string 'False'/'0'/'Tidak' tidak terbaca True."""
    if pd.api.types.is_bool_dtype(series):
        return series.fillna(False).astype(bool)
    if pd.api.types.is_numeric_dtype(series):
        return pd.to_numeric(series, errors="coerce").fillna(0).ne(0)
    truthy = {"true", "1", "yes", "ya", "y", "t"}
    return series.fillna("").astype(str).str.strip().str.lower().isin(truthy)


def _norm_col_key(name: object) -> str:
    return re.sub(r"[^a-z0-9]+", "", str(name).strip().lower())


def find_col(df: pd.DataFrame, candidates: list[str]) -> str | None:
    """Cari kolom via detect_col lalu fallback pencocokan longgar tanpa spasi/tanda baca."""
    if df is None or df.empty:
        return None
    hit = detect_col(df, candidates)
    if hit and hit in df.columns:
        return hit
    norm_map = {_norm_col_key(c): c for c in df.columns}
    for cand in candidates:
        k = _norm_col_key(cand)
        if k in norm_map:
            return norm_map[k]
    return None


def _prestandardize_for_wrangling(raw: pd.DataFrame) -> pd.DataFrame:
    """Selaraskan skema Data Recomendation.xlsx (Order_Items_Stage1) sebelum standardize_dataframe()."""
    df = raw.copy()
    df.columns = [str(c).strip() for c in df.columns]
    if not find_col(df, ["buyer_id", "Username (Pembeli)", "username", "customer_id", "ID Pembeli"]):
        uid_col = find_col(df, ["user_id"])
        if uid_col:
            df["buyer_id"] = df[uid_col]
    if not find_col(df, ["order_date", "Waktu Pesanan Dibuat", "Tanggal Pesanan", "created_at", "tanggal", "order_month"]):
        ts_col = find_col(df, ["order_timestamp"])
        if ts_col:
            df["order_date"] = df[ts_col]
    if not find_col(df, ["net_product_revenue", "Total Pembayaran", "net_revenue", "total_bayar", "revenue"]):
        sub_col = find_col(df, ["line_subtotal_net"])
        if sub_col:
            df["net_product_revenue"] = _safe_num(df[sub_col]).fillna(0.0)
    if not find_col(df, ["unit_price", "Harga Setelah Diskon", "price"]):
        up_col = find_col(df, ["unit_price_net"])
        if up_col:
            df["unit_price"] = _safe_num(df[up_col]).fillna(0.0)
    return df


def _ensure_tx_schema(df: pd.DataFrame) -> pd.DataFrame:
    """Pastikan kolom inti tersedia dengan tipe aman agar filter & chart bebas KeyError/TypeError."""
    out = df.copy()
    out.columns = [str(c).strip() for c in out.columns]

    if "order_id" not in out.columns:
        out["order_id"] = [f"ORD-{i}" for i in range(len(out))]
    else:
        out["order_id"] = out["order_id"].fillna("").astype(str).str.strip()

    if "buyer_id" not in out.columns:
        out["buyer_id"] = "buyer_unknown"
    else:
        out["buyer_id"] = out["buyer_id"].fillna("buyer_unknown").astype(str).str.strip().replace("", "buyer_unknown")

    if "SKU Induk" not in out.columns:
        if "product_name" in out.columns:
            out["SKU Induk"] = out["product_name"].fillna("SKU-UNKNOWN").astype(str).str.strip()
        else:
            out["SKU Induk"] = "SKU-UNKNOWN"
    else:
        out["SKU Induk"] = out["SKU Induk"].fillna("SKU-UNKNOWN").astype(str).str.strip().replace("", "SKU-UNKNOWN")

    if "product_name" not in out.columns:
        out["product_name"] = out["SKU Induk"]
    else:
        p_clean = out["product_name"].fillna("").astype(str).str.strip()
        out["product_name"] = p_clean.where(p_clean != "", out["SKU Induk"])

    if "category" not in out.columns:
        out["category"] = "Umum"
    else:
        out["category"] = out["category"].fillna("Umum").astype(str).str.strip().replace("", "Umum")

    if "order_month" not in out.columns:
        date_col = find_col(out, ["order_date", "order_timestamp", "Waktu Pesanan Dibuat", "Tanggal Pesanan"])
        if date_col:
            dt = pd.to_datetime(out[date_col], errors="coerce")
            out["order_month"] = dt.dt.strftime("%Y-%m").fillna("Tidak Tercatat")
        else:
            out["order_month"] = "Tidak Tercatat"
    elif pd.api.types.is_datetime64_any_dtype(out["order_month"]):
        out["order_month"] = out["order_month"].dt.strftime("%Y-%m").fillna("Tidak Tercatat")
    else:
        out["order_month"] = out["order_month"].fillna("Tidak Tercatat").astype(str).str.strip().replace("", "Tidak Tercatat")

    out["quantity"] = _safe_num(out["quantity"]).fillna(0.0) if "quantity" in out.columns else 1.0
    out["net_product_revenue"] = (
        _safe_num(out["net_product_revenue"]).fillna(0.0) if "net_product_revenue" in out.columns else 0.0
    )

    if "discount_rate" in out.columns:
        d_rate = _safe_num(out["discount_rate"], allow_thousands_dot=False).fillna(0.0).clip(lower=0.0)
        if not d_rate.empty and float(d_rate.max()) > 1.0:
            d_rate = (d_rate / 100.0).clip(upper=1.0)
        out["discount_rate"] = d_rate
    else:
        out["discount_rate"] = 0.0

    if "is_repeat_buyer" in out.columns:
        out["is_repeat_buyer"] = _safe_bool(out["is_repeat_buyer"])
    else:
        buyer_orders = out.groupby("buyer_id")["order_id"].transform("nunique")
        out["is_repeat_buyer"] = buyer_orders >= 2

    return out


def _extract_po_batch_series(series: pd.Series) -> pd.Series:
    """Ekstrak label sesi PO (mis. 'Batch PO-1 (2024-12)' -> 'PO-1') secara aman."""
    def _parse(val: object) -> str | None:
        if val is None or (isinstance(val, float) and pd.isna(val)):
            return None
        txt = str(val).strip()
        if not txt or txt.lower() == "nan":
            return None
        m = re.search(r"\b(PO\s*[-_]?\s*\d+)\b", txt, flags=re.IGNORECASE)
        if m:
            num = re.search(r"\d+", m.group(1))
            if num:
                return f"PO-{int(num.group(0))}"
        return None

    return series.apply(_parse)


def _natural_po_key(label: str) -> tuple[int, int, str]:
    s = str(label).strip()
    if s.lower() == "tidak tercatat":
        return (2, 0, s.lower())
    m = re.fullmatch(r"PO-(\d+)", s, flags=re.IGNORECASE)
    if m:
        return (0, int(m.group(1)), s.lower())
    return (1, 0, s.lower())


def _resolve_po_session_series(df: pd.DataFrame) -> tuple[pd.Series, str]:
    """Ambil sesi PO asli; utamakan ekstrak 'Batch PO-x' di Catatan bila open_po_session hasil fallback W1/W2."""
    po_col = find_col(df, ["open_po_session", "po_wave", "batch_po", "Batch PO", "sesi_po", "Sesi PO"])
    note_col = find_col(df, ["Catatan", "catatan_penjual", "seller_note"])

    if note_col is not None:
        extracted = _extract_po_batch_series(df[note_col])
        if extracted.notna().any():
            if po_col is None:
                return extracted.fillna("Tidak Tercatat"), f"{note_col} (ekstrak Batch PO)"
            po_vals = df[po_col].dropna().astype(str).str.strip()
            auto_pattern = po_vals.str.match(r"^PO-\d{4}-\d{2}-W[12]$")
            if not po_vals.empty and auto_pattern.mean() >= 0.8:
                return (
                    extracted.fillna(df[po_col].fillna("Tidak Tercatat").astype(str).str.strip()),
                    f"{note_col} (Batch PO)",
                )

    if po_col is not None:
        return (
            df[po_col].fillna("Tidak Tercatat").astype(str).str.strip().replace("", "Tidak Tercatat"),
            po_col,
        )
    return pd.Series(["Tidak Tercatat"] * len(df), index=df.index), ""


def _short_text(text: str, max_len: int = 24) -> str:
    s = " ".join(str(text).strip().split())
    if len(s) <= max_len:
        return s
    return s[: max(max_len - 1, 3)].rstrip() + "…"


def _split_item_tokens(val: object) -> list[str]:
    """Pisahkan item tunggal/multi-item dari string koma, list, tuple, set, atau frozenset."""
    if val is None:
        return []
    if isinstance(val, (list, tuple, set, frozenset)):
        return [str(x).strip() for x in val if str(x).strip() and str(x).strip().lower() != "nan"]
    if isinstance(val, float) and pd.isna(val):
        return []
    try:
        if pd.isna(val):
            return []
    except (TypeError, ValueError):
        pass

    raw = str(val).strip()
    if not raw or raw.lower() in {"nan", "none", "null", "[]", "{}", "set()", "frozenset()"}:
        return []

    if raw.startswith("frozenset(") and raw.endswith(")"):
        raw = raw[len("frozenset("):-1].strip()
    if (raw.startswith("[") and raw.endswith("]")) or (raw.startswith("{") and raw.endswith("}")):
        try:
            parsed = ast.literal_eval(raw)
            if isinstance(parsed, (list, tuple, set, frozenset)):
                return [str(x).strip() for x in parsed if str(x).strip() and str(x).strip().lower() != "nan"]
        except (ValueError, SyntaxError):
            raw = raw[1:-1].strip()

    tokens: list[str] = []
    for part in raw.split(","):
        cleaned = part.strip().strip("'").strip('"').strip()
        if cleaned and cleaned.lower() not in {"nan", "none", "null"}:
            tokens.append(cleaned)
    return tokens


def build_sku_maps(df: pd.DataFrame) -> tuple[dict[str, str], dict[str, str], dict[str, str]]:
    """Bangun peta SKU->Nama, lower(Nama/SKU)->SKU, dan SKU->Nama unik untuk dropdown."""
    sku_to_name: dict[str, str] = {}
    name_lookup_to_sku: dict[str, str] = {}
    if df is None or df.empty:
        return sku_to_name, name_lookup_to_sku, {}

    sku_col = find_col(df, ["SKU Induk", "sku_induk", "sku"])
    name_col = find_col(df, ["product_name", "nama_produk", "Nama Produk", "item_name"])
    if not sku_col:
        return sku_to_name, name_lookup_to_sku, {}

    work = df[[sku_col] + ([name_col] if name_col else [])].copy()
    work["_sku"] = work[sku_col].fillna("").astype(str).str.strip()
    work = work[work["_sku"] != ""]

    if name_col:
        work["_name"] = work[name_col].fillna("").astype(str).str.strip()
        for sku_val, grp in work.groupby("_sku", sort=False):
            non_empty = grp.loc[grp["_name"] != "", "_name"]
            best_name = str(non_empty.mode().iloc[0]) if not non_empty.empty else str(sku_val)
            sku_to_name[str(sku_val)] = best_name
    else:
        for sku_val in work["_sku"].unique().tolist():
            sku_to_name[str(sku_val)] = str(sku_val)

    counts: dict[str, int] = {}
    for nm in sku_to_name.values():
        counts[nm] = counts.get(nm, 0) + 1
    sku_to_option_label: dict[str, str] = {}
    for sku_val, nm in sku_to_name.items():
        sku_to_option_label[sku_val] = f"{nm} [{sku_val}]" if counts.get(nm, 0) > 1 else nm
        name_lookup_to_sku[sku_val.lower()] = sku_val
        if nm.lower() not in name_lookup_to_sku:
            name_lookup_to_sku[nm.lower()] = sku_val

    return sku_to_name, name_lookup_to_sku, sku_to_option_label


def token_to_sku(token: str, name_lookup_to_sku: dict[str, str]) -> str:
    t = str(token).strip()
    return name_lookup_to_sku.get(t.lower(), t)


def resolve_item_label(
    raw_val: object,
    sku_to_name: dict[str, str],
    name_lookup_to_sku: dict[str, str],
    use_product_name: bool,
    sep: str = " + ",
    short: bool = False,
    max_len: int = 24,
) -> str:
    """Konversi string SKU/Nama (tunggal atau multi-item) sesuai mode tampilan aktif."""
    tokens = _split_item_tokens(raw_val)
    if not tokens:
        return "-"
    resolved: list[str] = []
    for tok in tokens:
        canonical_sku = token_to_sku(tok, name_lookup_to_sku)
        lbl = sku_to_name.get(canonical_sku, tok) if use_product_name else canonical_sku
        if short:
            lbl = _short_text(lbl, max_len=max_len)
        resolved.append(lbl)
    return sep.join(resolved)


def make_unique_axis_labels(full_labels: list[str], fallback_ids: list[str], max_len: int = 20) -> list[str]:
    """Pastikan label sumbu grafik yang dipotong tetap unik agar Plotly tidak menggabung bar."""
    short_list = [_short_text(lbl, max_len=max_len) for lbl in full_labels]
    counts: dict[str, int] = {}
    for s in short_list:
        counts[s] = counts.get(s, 0) + 1
    out: list[str] = []
    seen: set[str] = set()
    for s, fid in zip(short_list, fallback_ids):
        candidate = s
        if counts.get(s, 0) > 1 or candidate in seen:
            suffix = str(fid).strip()[-4:]
            candidate = f"{_short_text(s, max(max_len - 5, 4))}·{suffix}"
            n = 2
            while candidate in seen:
                candidate = f"{_short_text(s, max(max_len - 6, 4))}·{n}"
                n += 1
        seen.add(candidate)
        out.append(candidate)
    return out


def normalize_rules_df(raw_df: pd.DataFrame | None) -> pd.DataFrame:
    """Standarisasi dataframe rekomendasi pasangan produk ke skema tunggal."""
    std_cols = ["antecedents", "consequents", "support", "confidence", "lift"]
    if raw_df is None or not isinstance(raw_df, pd.DataFrame) or raw_df.empty:
        return pd.DataFrame(columns=std_cols)

    df = raw_df.copy()
    rename_map: dict[str, str] = {}
    lower_cols = {str(c).strip().lower(): c for c in df.columns}
    alias_groups = {
        "antecedents": ["antecedents", "antecedent", "lhs", "source", "from_sku", "produk_pemicu", "item_a"],
        "consequents": ["consequents", "consequent", "rhs", "target", "to_sku", "rekomendasi_pasangan", "item_b"],
        "support": ["support", "sup", "support_pct"],
        "confidence": ["confidence", "conf", "confidence_pct"],
        "lift": ["lift", "lift_ratio", "skor_lift"],
    }
    for target_col, aliases in alias_groups.items():
        if target_col in df.columns:
            continue
        for alias in aliases:
            if alias in lower_cols:
                rename_map[lower_cols[alias]] = target_col
                break
    if rename_map:
        df = df.rename(columns=rename_map)

    if not {"antecedents", "consequents", "lift"}.issubset(set(df.columns)):
        return pd.DataFrame(columns=std_cols)

    df["antecedents"] = df["antecedents"].apply(lambda v: ", ".join(_split_item_tokens(v)))
    df["consequents"] = df["consequents"].apply(lambda v: ", ".join(_split_item_tokens(v)))
    df = df[(df["antecedents"] != "") & (df["consequents"] != "")].copy()
    if df.empty:
        return pd.DataFrame(columns=std_cols)

    for col in ("support", "confidence", "lift"):
        df[col] = (
            _safe_num(df[col], allow_thousands_dot=False)
            if col in df.columns
            else float("nan")
        )

    for pct_col in ("support", "confidence"):
        valid = df[pct_col].dropna()
        if not valid.empty and float(valid.max()) > 1.0:
            df[pct_col] = df[pct_col] / 100.0

    df = df.dropna(subset=["lift"]).sort_values(
        by=["lift", "confidence", "support"],
        ascending=False,
        na_position="last",
    )
    df = df.drop_duplicates(subset=["antecedents", "consequents"], keep="first")
    extra_cols = [c for c in df.columns if c not in std_cols]
    return df[std_cols + extra_cols].reset_index(drop=True)


def parse_json_rules_bytes(file_bytes: bytes) -> pd.DataFrame:
    """Baca JSON array maupun objek wrapper (mis. {'rules': [...]}) untuk pasangan produk."""
    text = file_bytes.decode("utf-8-sig")
    payload = json.loads(text)
    if isinstance(payload, list):
        return pd.DataFrame(payload)
    if isinstance(payload, dict):
        for key in ("rules", "association_rules", "data", "items", "results"):
            if isinstance(payload.get(key), list):
                return pd.DataFrame(payload[key])
        return pd.DataFrame([payload])
    return pd.DataFrame()


def compute_personal_recommendations(
    df: pd.DataFrame,
    rules_df: pd.DataFrame,
    buyer_id: str,
    name_lookup_to_sku: dict[str, str],
    top_k: int = 5,
) -> tuple[pd.DataFrame, list[dict]]:
    """Rekomendasi personal pembeli: riwayat + pemicu pola beli bareng, fallback skor interaksi implisit."""
    buyer_df = df[df["buyer_id"].astype(str) == str(buyer_id)].copy()
    if buyer_df.empty:
        return pd.DataFrame(), []

    buyer_df["SKU Induk"] = buyer_df["SKU Induk"].astype(str).str.strip()
    hist_df = (
        buyer_df.groupby("SKU Induk", as_index=False)
        .agg(
            product_name=("product_name", "first"),
            qty=("quantity", "sum"),
            orders=("order_id", "nunique"),
            spend=("net_product_revenue", "sum"),
        )
        .sort_values(["orders", "qty", "spend"], ascending=False)
        .reset_index(drop=True)
    )
    bought_skus = set(hist_df["SKU Induk"].astype(str).tolist())
    bought_lower = {s.lower() for s in bought_skus}

    candidates: dict[str, dict] = {}

    if rules_df is not None and not rules_df.empty:
        for _, rr in rules_df.iterrows():
            ant_skus = [token_to_sku(t, name_lookup_to_sku) for t in _split_item_tokens(rr["antecedents"])]
            con_skus = [token_to_sku(t, name_lookup_to_sku) for t in _split_item_tokens(rr["consequents"])]
            if not ant_skus or not con_skus:
                continue
            if not all(a.lower() in bought_lower for a in ant_skus):
                continue
            lift_val = float(rr["lift"]) if pd.notna(rr["lift"]) else 0.0
            conf_raw = rr.get("confidence")
            conf_val = float(conf_raw) if pd.notna(conf_raw) else 0.0
            sup_val = float(rr["support"]) if pd.notna(rr.get("support")) else None
            score = lift_val * max(conf_val, 0.05)
            for c_sku in con_skus:
                if c_sku.lower() in bought_lower:
                    continue
                prev = candidates.get(c_sku)
                if prev is None or score > prev["score"]:
                    candidates[c_sku] = {
                        "sku": c_sku,
                        "source": "Pola Beli Bareng + Riwayat",
                        "trigger_skus": ", ".join(ant_skus),
                        "lift": lift_val,
                        "confidence": conf_val if pd.notna(conf_raw) else None,
                        "support": sup_val,
                        "score": score,
                        "interaction_score": None,
                    }

    recs = sorted(candidates.values(), key=lambda x: x["score"], reverse=True)[:top_k]

    if len(recs) < top_k:
        used_skus = bought_lower | {r["sku"].lower() for r in recs}
        inter_col = find_col(df, ["implicit_interaction_score", "interaction_score"])
        pop_agg = (
            df.groupby("SKU Induk", as_index=False)
            .agg(orders=("order_id", "nunique"), qty=("quantity", "sum"))
        )
        use_inter = False
        if inter_col:
            inter_num = _safe_num(df[inter_col], allow_thousands_dot=False).fillna(0.0)
            if inter_num.gt(0).any():
                inter_s = df.assign(_iscore=inter_num).groupby("SKU Induk", as_index=False)["_iscore"].sum()
                pop_agg = pop_agg.merge(inter_s, on="SKU Induk", how="left")
                pop_agg["_rank_score"] = pop_agg["_iscore"].fillna(0.0)
                fallback_reason = "Minat Belanja Tinggi"
                use_inter = True
            else:
                pop_agg["_rank_score"] = pop_agg["orders"] * 0.7 + pop_agg["qty"] * 0.3
                fallback_reason = "Populer Belum Dibeli"
        else:
            pop_agg["_rank_score"] = pop_agg["orders"] * 0.7 + pop_agg["qty"] * 0.3
            fallback_reason = "Populer Belum Dibeli"

        pop_agg = pop_agg.sort_values("_rank_score", ascending=False)
        for _, pr in pop_agg.iterrows():
            sku_cand = str(pr["SKU Induk"]).strip()
            if sku_cand.lower() in used_skus:
                continue
            recs.append(
                {
                    "sku": sku_cand,
                    "source": fallback_reason,
                    "trigger_skus": "",
                    "lift": None,
                    "confidence": None,
                    "support": None,
                    "score": float(pr["_rank_score"]),
                    "interaction_score": float(pr["_rank_score"]) if use_inter else None,
                }
            )
            used_skus.add(sku_cand.lower())
            if len(recs) >= top_k:
                break

    return hist_df, recs


def apply_kriyatrack_plotly_theme(
    fig: go.Figure,
    hovermode: str = "x unified",
    dark_mode: bool = False,
    height: int = 380,
    legend_pos: str = "top",
    bottom_margin: int | None = None,
    top_margin: int | None = None,
) -> go.Figure:
    """Standarisasi visual Plotly: 6 warna unik, bebas tabrakan judul-legenda, responsif."""
    pal = get_palette(dark_mode)
    chart_title = "#ECFDF5" if dark_mode else "#122B1E"
    chart_text = "#C3D6CC" if dark_mode else "#3C5549"
    colorway = (
        ["#56B88A", "#9BE2BE", "#2E7D5B", "#E0B354", "#6C9BB8", "#C8E6D6"]
        if dark_mode
        else ["#173324", "#2E7D5B", "#52A87E", "#8FC7AA", "#D49A3A", "#3D5A6C"]
    )
    existing_title = (
        fig.layout.title.text
        if (fig.layout.title and fig.layout.title.text)
        else None
    )

    if legend_pos == "bottom":
        legend_cfg = dict(
            orientation="h",
            yref="container",
            y=0.02,
            yanchor="bottom",
            xanchor="center",
            x=0.5,
            title_text="",
            font=dict(color=chart_text, size=10.5),
            itemwidth=30,
        )
        t_margin = 52 if existing_title else 26
        b_margin = 104
    else:
        legend_cfg = dict(
            orientation="h",
            yanchor="bottom",
            y=1.02,
            xanchor="right",
            x=1,
            title_text="",
            font=dict(color=chart_text, size=10.5),
        )
        t_margin = 70 if existing_title else 36
        b_margin = 46

    if top_margin is not None:
        t_margin = top_margin
    if bottom_margin is not None:
        b_margin = bottom_margin

    layout_kwargs: dict = dict(
        template="plotly_dark" if dark_mode else "plotly_white",
        autosize=True,
        height=height,
        colorway=colorway,
        paper_bgcolor=pal["surface"],
        plot_bgcolor=pal["surface"],
        font=dict(family="Inter, sans-serif", color=chart_text, size=12),
        hovermode=hovermode,
        hoverlabel=dict(
            bgcolor=pal["hover_bg"],
            bordercolor=pal["hover_border"],
            font=dict(color=pal["hover_text"], size=11.5),
            align="left",
            namelength=-1,
        ),
        margin=dict(l=18, r=18, t=t_margin, b=b_margin),
        legend=legend_cfg,
    )
    if existing_title:
        layout_kwargs["title"] = dict(
            text=existing_title,
            font=dict(family="Inter, sans-serif", color=chart_title, size=14),
            x=0.01,
            xanchor="left",
            y=0.97,
            yanchor="top",
            yref="container",
        )

    fig.update_layout(**layout_kwargs)
    fig.update_xaxes(
        showgrid=hovermode == "y unified",
        gridcolor=pal["grid"],
        zeroline=False,
        linecolor=pal["border"],
        tickfont=dict(color=chart_text, size=11),
        title_font=dict(color=chart_text, size=11.5),
        automargin=True,
    )
    fig.update_yaxes(
        showgrid=hovermode != "y unified",
        gridcolor=pal["grid"],
        zeroline=False,
        linecolor=pal["border"],
        tickfont=dict(color=chart_text, size=11),
        title_font=dict(color=chart_text, size=11.5),
        automargin=True,
    )
    if "yaxis2" in fig.layout and fig.layout.yaxis2.overlaying:
        fig.update_layout(
            yaxis2=dict(
                tickfont=dict(color=chart_text, size=11),
                title_font=dict(color=chart_text, size=11.5),
                linecolor=pal["border"],
                showgrid=False,
                automargin=True,
            )
        )
    if fig.layout.annotations:
        updated_anns = []
        for ann in fig.layout.annotations:
            ann_dict = ann.to_plotly_json()
            font_cfg = dict(ann_dict.get("font") or {})
            if not font_cfg.get("color"):
                font_cfg["color"] = chart_text
            ann_dict["font"] = font_cfg
            updated_anns.append(ann_dict)
        fig.update_layout(annotations=updated_anns)

    return fig


def render_plotly(fig: go.Figure, key: str) -> None:
    """Render Plotly responsif penuh, modebar hanya saat hover, dan tanpa scrollZoom."""
    st.plotly_chart(
        fig,
        use_container_width=True,
        theme=None,
        key=key,
        config={
            "displayModeBar": "hover",
            "displaylogo": False,
            "responsive": True,
            "scrollZoom": False,
        },
    )


# ---------------------------------------------------------------------------
# 3. Cache Pembacaan File & Analitik (Pergantian Tema/Label Jadi Instan)
# ---------------------------------------------------------------------------
def _data_dir_signature() -> tuple:
    data_dir = Path("data")
    if not data_dir.is_dir():
        return ()
    return tuple(
        sorted(
            (p.name, p.stat().st_mtime_ns, p.stat().st_size)
            for p in data_dir.iterdir()
            if p.is_file()
        )
    )


@st.cache_data(show_spinner=False)
def _load_demo() -> pd.DataFrame:
    return generate_demo_dataset()


@st.cache_data(show_spinner=False)
def _load_uploaded_tabular(file_bytes: bytes, file_name: str) -> pd.DataFrame:
    buf = io.BytesIO(file_bytes)
    buf.name = file_name
    if file_name.lower().endswith(".json"):
        return parse_json_rules_bytes(file_bytes)
    return read_tabular_file(buf)


@st.cache_data(show_spinner=False)
def _load_uploaded_tx(file_bytes: bytes, file_name: str) -> pd.DataFrame:
    return standardize_dataframe(_prestandardize_for_wrangling(_load_uploaded_tabular(file_bytes, file_name)))


@st.cache_data(show_spinner=False)
def _load_local_dataset_cached(_sig: tuple) -> tuple[pd.DataFrame | None, str]:
    return try_load_local_dataset()


@st.cache_data(show_spinner=False)
def _load_local_forecast_cached(_sig: tuple) -> pd.DataFrame | None:
    return try_load_local_forecast()


@st.cache_data(show_spinner=False)
def _load_local_rules_info_cached(_sig: tuple) -> tuple[pd.DataFrame | None, str]:
    """Deteksi file aturan pasangan produk lokal lewat wrangling atau scan langsung folder data/."""
    data_dir = Path("data")
    detected_name = ""
    if data_dir.is_dir():
        for p in sorted(data_dir.iterdir(), key=lambda x: (0 if "association_rule" in x.name.lower() else 1, x.name.lower())):
            low = p.name.lower()
            if p.is_file() and any(k in low for k in ("rule", "apriori", "bundle")) and low.endswith((".json", ".csv", ".xlsx", ".xls")):
                detected_name = p.name
                break

    rules_df = try_load_local_rules()
    if rules_df is not None and not rules_df.empty:
        norm = normalize_rules_df(rules_df)
        if not norm.empty:
            label = f"data/{detected_name}" if detected_name else "Data pasangan produk lokal (folder data/)"
            return norm, label

    if data_dir.is_dir():
        for p in sorted(data_dir.iterdir(), key=lambda x: (0 if "association_rule" in x.name.lower() else 1, x.name.lower())):
            low = p.name.lower()
            if not (p.is_file() and any(k in low for k in ("rule", "apriori", "bundle"))):
                continue
            try:
                raw_bytes = p.read_bytes()
                if low.endswith(".json"):
                    cand = parse_json_rules_bytes(raw_bytes)
                elif low.endswith((".csv", ".xlsx", ".xls")):
                    cand = _load_uploaded_tabular(raw_bytes, p.name)
                else:
                    continue
                norm = normalize_rules_df(cand)
                if not norm.empty:
                    return norm, f"data/{p.name}"
            except Exception:
                continue

    return None, ""


@st.cache_data(show_spinner=False)
def _cached_forecast(
    monthly_df: pd.DataFrame,
    external_forecast: pd.DataFrame | None,
) -> tuple[pd.DataFrame, str]:
    return compute_forecast_6m(monthly_df, external_forecast)


@st.cache_data(show_spinner=False)
def _cached_pareto(df: pd.DataFrame) -> pd.DataFrame:
    return compute_pareto_table(df)


@st.cache_data(show_spinner=False)
def _cached_personas(df: pd.DataFrame) -> pd.DataFrame:
    return compute_cart_personas(df)


@st.cache_data(show_spinner=False)
def _cached_rules(
    df: pd.DataFrame,
    external_rules: pd.DataFrame | None,
    min_lift: float,
) -> pd.DataFrame:
    return normalize_rules_df(compute_association_rules(df, external_rules, min_lift=min_lift))


def _apply_auto_thresholds(target_lift: float, target_sup_pct: float) -> None:
    """Callback aman untuk menyesuaikan slider Kekuatan Pasangan & Frekuensi Dibeli Bareng sebelum rerun."""
    st.session_state["min_lift_slider"] = float(target_lift)
    st.session_state["min_support_slider"] = float(target_sup_pct)


def _compute_basket_diagnostics(df: pd.DataFrame) -> dict:
    """Hitung statistik ukuran keranjang di level pesanan & level pembeli."""
    if df is None or df.empty or "SKU Induk" not in df.columns:
        return {"orders": 0, "multi_orders": 0, "buyers": 0, "multi_buyers": 0}
    orders = int(df["order_id"].nunique()) if "order_id" in df.columns else 0
    multi_orders = (
        int((df.groupby("order_id")["SKU Induk"].nunique() >= 2).sum())
        if "order_id" in df.columns
        else 0
    )
    buyers = int(df["buyer_id"].nunique()) if "buyer_id" in df.columns else 0
    multi_buyers = (
        int((df.groupby("buyer_id")["SKU Induk"].nunique() >= 2).sum())
        if "buyer_id" in df.columns
        else 0
    )
    return {
        "orders": orders,
        "multi_orders": multi_orders,
        "buyers": buyers,
        "multi_buyers": multi_buyers,
    }


@st.cache_data(show_spinner=False)
def _cached_fallback_rules(
    df: pd.DataFrame,
    basket_mode: str,
    min_lift: float = 1.0,
    max_basket_size: int = 40,
    max_rules: int = 300,
) -> pd.DataFrame:
    """Hitung pasangan beli bareng 1->1 (A -> B) otomatis bila 1 pesanan hanya berisi 1 jenis produk."""
    std_cols = ["antecedents", "consequents", "support", "confidence", "lift"]
    if df is None or df.empty or "SKU Induk" not in df.columns:
        return pd.DataFrame(columns=std_cols)

    work = df.copy()
    work["_sku"] = work["SKU Induk"].fillna("").astype(str).str.strip()
    work = work[work["_sku"] != ""]
    if work.empty:
        return pd.DataFrame(columns=std_cols)

    if basket_mode == "buyer_po" and "buyer_id" in work.columns:
        po_series, _ = _resolve_po_session_series(work)
        work = work.assign(_po_tmp=po_series)
        work = work[work["_po_tmp"] != "Tidak Tercatat"]
        if work.empty:
            return pd.DataFrame(columns=std_cols)
        work["_basket"] = (
            work["buyer_id"].fillna("").astype(str).str.strip()
            + "__"
            + work["_po_tmp"].astype(str).str.strip()
        )
    elif basket_mode == "buyer_month" and {"buyer_id", "order_month"}.issubset(work.columns):
        work["_basket"] = (
            work["buyer_id"].fillna("").astype(str).str.strip()
            + "__"
            + work["order_month"].fillna("").astype(str).str.strip()
        )
    elif basket_mode == "buyer" and "buyer_id" in work.columns:
        work["_basket"] = work["buyer_id"].fillna("").astype(str).str.strip()
    elif "order_id" in work.columns:
        work["_basket"] = work["order_id"].fillna("").astype(str).str.strip()
    else:
        return pd.DataFrame(columns=std_cols)

    work = work[work["_basket"].notna() & (work["_basket"] != "")]
    if work.empty:
        return pd.DataFrame(columns=std_cols)

    baskets_raw = work.groupby("_basket")["_sku"].apply(lambda s: sorted(set(s.tolist())))
    n_baskets = int(len(baskets_raw))
    if n_baskets == 0:
        return pd.DataFrame(columns=std_cols)

    item_counts: Counter = Counter()
    pair_counts: Counter = Counter()
    multi_baskets = 0

    for items in baskets_raw:
        for it in items:
            item_counts[it] += 1
        if len(items) < 2:
            continue
        multi_baskets += 1
        capped = items[:max_basket_size] if len(items) > max_basket_size else items
        for a, b in combinations(capped, 2):
            pair_counts[(a, b)] += 1

    if multi_baskets == 0 or not pair_counts:
        return pd.DataFrame(columns=std_cols)

    rows: list[dict] = []
    for (a, b), ab_cnt in pair_counts.items():
        sup_ab = ab_cnt / n_baskets
        sup_a = item_counts[a] / n_baskets
        sup_b = item_counts[b] / n_baskets
        if sup_a <= 0 or sup_b <= 0:
            continue

        conf_ab = ab_cnt / item_counts[a]
        lift_ab = conf_ab / sup_b
        if lift_ab >= min_lift:
            rows.append(
                {
                    "antecedents": a,
                    "consequents": b,
                    "support": sup_ab,
                    "confidence": conf_ab,
                    "lift": lift_ab,
                }
            )

        conf_ba = ab_cnt / item_counts[b]
        lift_ba = conf_ba / sup_a
        if lift_ba >= min_lift:
            rows.append(
                {
                    "antecedents": b,
                    "consequents": a,
                    "support": sup_ab,
                    "confidence": conf_ba,
                    "lift": lift_ba,
                }
            )

    if not rows:
        return pd.DataFrame(columns=std_cols)

    return (
        pd.DataFrame(rows)
        .sort_values(by=["lift", "confidence", "support"], ascending=False)
        .head(max_rules)
        .reset_index(drop=True)
    )


# ---------------------------------------------------------------------------
# 4. Filter Sidebar Dinamis & Sinkronisasi Antar Tab
# ---------------------------------------------------------------------------
def render_sidebar_filters(
    df: pd.DataFrame,
    dark_mode: bool,
    show_product_name: bool,
    sku_to_option_label: dict[str, str],
) -> dict:
    """Render filter sidebar dinamis & kembalikan dictionary parameter filter."""
    month_col = find_col(df, ["order_month", "month_period", "month", "bulan"])
    cat_col = find_col(df, ["category", "product_category", "kategori"])
    po_col = find_col(df, ["open_po_session", "po_wave", "batch_po", "sesi_po"])
    sku_col = find_col(df, ["SKU Induk", "sku_induk", "sku"])

    st.sidebar.markdown(
        f'<div style="display:flex;align-items:center;gap:8px;margin:10px 0 6px 0;">'
        f'{icon_img_tag("sliders", color=get_palette(dark_mode)["primary"], size=16)}'
        f'<span style="font-size:0.86rem;font-weight:700;color:{get_palette(dark_mode)["text"]};">Filter Data Global</span></div>',
        unsafe_allow_html=True,
    )

    month_start, month_end = None, None
    if month_col:
        months = sorted([m for m in df[month_col].dropna().astype(str).unique().tolist() if m not in {"NaT", ""}])
        if len(months) >= 2:
            month_start, month_end = st.sidebar.select_slider(
                "Rentang Bulan",
                options=months,
                value=(months[0], months[-1]),
            )
        elif len(months) == 1:
            month_start = month_end = months[0]

    categories: list[str] = []
    if cat_col:
        cat_opts = sorted(df[cat_col].dropna().astype(str).unique().tolist())
        if "filter_cat_select" not in st.session_state:
            st.session_state["filter_cat_select"] = []
        else:
            st.session_state["filter_cat_select"] = [
                x for x in st.session_state["filter_cat_select"] if x in cat_opts
            ]
        categories = st.sidebar.multiselect(
            "Kategori Produk",
            options=cat_opts,
            key="filter_cat_select",
        )

    po_waves: list[str] = []
    if po_col:
        po_opts = sorted(df[po_col].dropna().astype(str).unique().tolist(), key=_natural_po_key)
        if "filter_po_select" not in st.session_state:
            st.session_state["filter_po_select"] = []
        else:
            st.session_state["filter_po_select"] = [
                x for x in st.session_state["filter_po_select"] if x in po_opts
            ]
        po_waves = st.sidebar.multiselect(
            "Sesi Open PO",
            options=po_opts,
            key="filter_po_select",
        )

    skus: list[str] = []
    if sku_col:
        sku_source = df[df[cat_col].astype(str).isin(categories)] if (cat_col and categories) else df
        sku_opts = sorted(sku_source[sku_col].dropna().astype(str).unique().tolist())
        if show_product_name:
            sku_opts = sorted(sku_opts, key=lambda s: sku_to_option_label.get(s, s).lower())
        if "filter_sku_select" not in st.session_state:
            st.session_state["filter_sku_select"] = []
        else:
            st.session_state["filter_sku_select"] = [
                x for x in st.session_state["filter_sku_select"] if x in sku_opts
            ]
        skus = st.sidebar.multiselect(
            "Produk" if show_product_name else "SKU Induk",
            options=sku_opts,
            format_func=(lambda s: sku_to_option_label.get(s, s)) if show_product_name else str,
            key="filter_sku_select",
        )

    return {
        "month_start": month_start,
        "month_end": month_end,
        "categories": categories,
        "po_waves": po_waves,
        "skus": skus,
    }


def apply_filters(df: pd.DataFrame, filters: dict) -> pd.DataFrame:
    """Terapkan dictionary filter sidebar ke dataframe utama."""
    out = df.copy()
    month_col = find_col(out, ["order_month", "month_period", "month", "bulan"])
    cat_col = find_col(out, ["category", "product_category", "kategori"])
    po_col = find_col(out, ["open_po_session", "po_wave", "batch_po", "sesi_po"])
    sku_col = find_col(out, ["SKU Induk", "sku_induk", "sku"])

    if month_col and filters.get("month_start") and filters.get("month_end"):
        out = out[
            (out[month_col].astype(str) >= str(filters["month_start"]))
            & (out[month_col].astype(str) <= str(filters["month_end"]))
        ]
    if cat_col and filters.get("categories"):
        out = out[out[cat_col].astype(str).isin([str(x) for x in filters["categories"]])]
    if po_col and filters.get("po_waves"):
        out = out[out[po_col].astype(str).isin([str(x) for x in filters["po_waves"]])]
    if sku_col and filters.get("skus"):
        out = out[out[sku_col].astype(str).isin([str(x) for x in filters["skus"]])]
    return out


def filter_association_rules(
    rules_df: pd.DataFrame,
    filters: dict,
    name_lookup_to_sku: dict[str, str],
    min_lift: float = 1.2,
    min_support: float = 0.015,
) -> pd.DataFrame:
    """Filter pasangan rekomendasi produk berdasarkan kekuatan pasangan, frekuensi bareng, & pilihan produk."""
    if rules_df is None or rules_df.empty:
        return pd.DataFrame(columns=["antecedents", "consequents", "support", "confidence", "lift"])

    out = rules_df.copy()
    out = out[pd.to_numeric(out["lift"], errors="coerce") >= float(min_lift)]

    if "support" in out.columns and min_support > 0:
        sup_num = pd.to_numeric(out["support"], errors="coerce")
        if sup_num.notna().any():
            out = out[sup_num >= float(min_support)]

    selected_skus = {str(s).strip().lower() for s in filters.get("skus", [])}
    if selected_skus:
        def _match(row: pd.Series) -> bool:
            items_a = {token_to_sku(p, name_lookup_to_sku).lower() for p in _split_item_tokens(row["antecedents"])}
            items_c = {token_to_sku(p, name_lookup_to_sku).lower() for p in _split_item_tokens(row["consequents"])}
            return bool((items_a | items_c) & selected_skus)

        out = out[out.apply(_match, axis=1)]

    return out.reset_index(drop=True)


# ---------------------------------------------------------------------------
# 5. Inisialisasi Aplikasi & Sidebar Kontrol Tema, Label, + Upload Mandiri
# ---------------------------------------------------------------------------
dark_mode, embed_mode, show_product_name = setup_page()
theme_tag = "dark" if dark_mode else "light"
label_tag = "name" if show_product_name else "sku"
pal = get_palette(dark_mode)

with st.sidebar:
    st.markdown(brand_badge_svg(dark_mode=dark_mode), unsafe_allow_html=True)
    st.markdown("<div style='height:8px'></div>", unsafe_allow_html=True)

    theme_icon = "moon" if dark_mode else "sun"
    st.markdown(
        f'<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">'
        f'{icon_img_tag(theme_icon, color=pal["primary"], size=16)}'
        f'<span style="font-size:0.84rem;font-weight:700;color:{pal["text"]};">Tampilan Dashboard</span></div>',
        unsafe_allow_html=True,
    )
    st.toggle(
        "Mode Gelap (Dark Theme)",
        key="dark_mode_toggle",
        on_change=_on_sidebar_toggle_change,
    )
    st.toggle(
        "Tampilkan Nama Produk",
        key="show_product_name_toggle",
        on_change=_on_label_toggle_change,
        help="Matikan untuk menampilkan kode SKU Induk di seluruh grafik, filter, dan rekomendasi.",
    )

    st.divider()

    st.markdown(
        f'<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">'
        f'{icon_img_tag("upload", color=pal["primary"], size=16)}'
        f'<span style="font-size:0.84rem;font-weight:700;color:{pal["text"]};">Sumber Data Mandiri</span></div>',
        unsafe_allow_html=True,
    )
    uploaded_tx = st.file_uploader(
        "Dataset Transaksi (.xlsx / .csv)",
        type=["xlsx", "xls", "csv"],
        key="tx_uploader",
    )
    uploaded_fc = st.file_uploader(
        "Proyeksi 6 Bulan AI (opsional)",
        type=["xlsx", "xls", "csv"],
        key="fc_uploader",
    )
    uploaded_rules = st.file_uploader(
        "Data Pasangan Produk JSON/CSV (opsional)",
        type=["json", "csv", "xlsx"],
        key="rules_uploader",
    )


# ---------------------------------------------------------------------------
# 6. Muat Data (Upload > Lokal data/ > Simulasi Demo)
# ---------------------------------------------------------------------------
data_sig = _data_dir_signature()

if uploaded_tx is not None:
    try:
        df_raw = _load_uploaded_tx(uploaded_tx.getvalue(), uploaded_tx.name)
        data_source_label = f"Upload: {uploaded_tx.name}"
        is_demo = False
    except Exception as exc:
        st.error(f"Gagal membaca file transaksi: {exc}")
        st.stop()
else:
    local_df, local_label = _load_local_dataset_cached(data_sig)
    if local_df is not None:
        df_raw = local_df
        data_source_label = local_label
        is_demo = False
    else:
        df_raw = _load_demo()
        data_source_label = "Simulasi Demo Chiessewby (letakkan Excel di folder data/ untuk data asli)"
        is_demo = True

df_raw = _ensure_tx_schema(df_raw)

ext_forecast = None
if uploaded_fc is not None:
    try:
        ext_forecast = _load_uploaded_tabular(uploaded_fc.getvalue(), uploaded_fc.name)
    except Exception as exc:
        st.sidebar.warning(f"File proyeksi tidak terbaca: {exc}")
else:
    ext_forecast = _load_local_forecast_cached(data_sig)

ext_rules = None
ext_rules_label = ""
if uploaded_rules is not None:
    try:
        ext_rules = normalize_rules_df(_load_uploaded_tabular(uploaded_rules.getvalue(), uploaded_rules.name))
        if not ext_rules.empty:
            ext_rules_label = f"Upload: {uploaded_rules.name}"
        else:
            st.sidebar.warning("File pasangan produk terbaca, namun kolom produk pemicu/rekomendasi/kekuatan belum sesuai.")
            ext_rules = None
    except Exception as exc:
        st.sidebar.warning(f"File pasangan produk tidak terbaca: {exc}")
else:
    ext_rules, ext_rules_label = _load_local_rules_info_cached(data_sig)

sku_to_name, name_lookup_to_sku, sku_to_option_label = build_sku_maps(df_raw)

with st.sidebar:
    st.divider()
filters = render_sidebar_filters(
    df_raw,
    dark_mode=dark_mode,
    show_product_name=show_product_name,
    sku_to_option_label=sku_to_option_label,
)
df_filtered = apply_filters(df_raw, filters)


# ---------------------------------------------------------------------------
# 7. Header Utama + Switch Nama Produk/SKU & Tema (Responsif di HP & Embed)
# ---------------------------------------------------------------------------
hdr_left, hdr_mid, hdr_right = st.columns([3.8, 1.35, 1.15], vertical_alignment="center")
with hdr_left:
    mark_layout_row("kt-hdr-row")
    st.markdown(f'<div class="kt-brand-wrap">{brand_logo_svg(dark_mode=dark_mode, height=38)}</div>', unsafe_allow_html=True)
with hdr_mid:
    label_btn_text = "Ke SKU Induk" if show_product_name else "Ke Nama Produk"
    st.button(
        label_btn_text,
        key="quick_label_btn",
        use_container_width=True,
        on_click=_flip_label_mode,
        help="Beralih antara tampilan Nama Produk (ramah baca) dan kode SKU Induk.",
    )
with hdr_right:
    btn_label = "Mode Terang" if dark_mode else "Mode Gelap"
    st.button(btn_label, key="quick_theme_btn", use_container_width=True, on_click=_flip_theme)

st.markdown("<div style='height:8px'></div>", unsafe_allow_html=True)

if is_demo:
    render_banner(
        f"Menampilkan <b>{html.escape(data_source_label)}</b> — atau unggah <code>Model_Ready_Dataset_Chiessewby.xlsx</code> lewat sidebar kiri.",
        icon_name="database",
        dark_mode=dark_mode,
    )

if df_filtered.empty:
    st.warning("Tidak ada transaksi yang cocok dengan kombinasi filter sidebar saat ini. Silakan ubah atau reset filter.")
    st.stop()


# ---------------------------------------------------------------------------
# 8. Baris KPI Ringkas (4 Kartu -> 2x2 di Tablet/Split -> 1 Kolom di HP)
# ---------------------------------------------------------------------------
total_rev = float(df_filtered["net_product_revenue"].sum())
total_orders = int(df_filtered["order_id"].nunique())
aov = total_rev / total_orders if total_orders > 0 else 0.0
buyer_unique = int(df_filtered["buyer_id"].nunique())
repeat_buyer_count = int(df_filtered.loc[df_filtered["is_repeat_buyer"], "buyer_id"].nunique())
repeat_rate = (repeat_buyer_count / buyer_unique * 100.0) if buyer_unique > 0 else 0.0

k1, k2, k3, k4 = st.columns(4)
with k1:
    mark_layout_row("kt-kpi-row")
    render_kpi_card(
        "Pendapatan Bersih",
        fmt_rupiah(total_rev),
        delta=f"{fmt_int(len(df_filtered))} baris item",
        icon_name="wallet",
        dark_mode=dark_mode,
        delta_positive=True,
    )
with k2:
    render_kpi_card(
        "Total Pesanan Unik",
        fmt_int(total_orders),
        delta=f"{fmt_int(df_filtered['quantity'].sum())} unit terjual",
        icon_name="shopping_bag",
        dark_mode=dark_mode,
        delta_positive=True,
    )
with k3:
    render_kpi_card(
        "Rata-rata Nilai Pesanan",
        fmt_rupiah(aov),
        delta="AOV per order",
        icon_name="bar_chart",
        dark_mode=dark_mode,
        delta_positive=True,
    )
with k4:
    render_kpi_card(
        "Rasio Repeat Buyer",
        f"{repeat_rate:.1f}%",
        delta=f"{fmt_int(repeat_buyer_count)} dari {fmt_int(buyer_unique)} pembeli",
        icon_name="users",
        dark_mode=dark_mode,
        delta_positive=repeat_rate >= 25.0,
    )

st.markdown("<div style='height:14px'></div>", unsafe_allow_html=True)


# ---------------------------------------------------------------------------
# 9. Navigasi Empat Halaman (Geser Horizontal Halus di Layar Kecil)
# ---------------------------------------------------------------------------
TAB_TREND = "Tren Penjualan & Forecasting"
TAB_PRODUCT = "Produk Terlaris & Prioritas Stok"
TAB_BUNDLE = "Paket Bundling & Rekomendasi"
TAB_PO = "Status PO & Pengiriman"

active_tab = st.radio(
    "Navigasi Dashboard",
    options=[TAB_TREND, TAB_PRODUCT, TAB_BUNDLE, TAB_PO],
    horizontal=True,
    label_visibility="collapsed",
    key="active_tab_nav",
)

# ================= TAB 1: Tren Penjualan & Forecasting =====================
if active_tab == TAB_TREND:
    render_section_header(
        "Tren Pendapatan Aktual & Proyeksi 6 Bulan",
        "Tersinkronisasi otomatis dengan filter bulan, kategori, sesi PO, dan produk/SKU di sidebar.",
        icon_name="trending_up",
        dark_mode=dark_mode,
    )

    monthly_df = (
        df_filtered.groupby("order_month", as_index=False)
        .agg(
            net_product_revenue=("net_product_revenue", "sum"),
            orders=("order_id", "nunique"),
            qty=("quantity", "sum"),
        )
        .sort_values("order_month")
        .reset_index(drop=True)
    )
    forecast_df, fc_source = _cached_forecast(monthly_df, ext_forecast)

    fig_trend = go.Figure()
    fig_trend.add_trace(
        go.Scatter(
            x=monthly_df["order_month"].astype(str),
            y=monthly_df["net_product_revenue"],
            name="Aktual",
            mode="lines+markers",
            line=dict(color=pal["primary"], width=3),
            marker=dict(size=6, color=pal["primary"]),
            hovertemplate="Aktual: Rp %{y:,.0f}<extra></extra>",
        )
    )

    if forecast_df is not None and not forecast_df.empty and not monthly_df.empty:
        fc_work = forecast_df.copy()
        fc_work["order_month"] = fc_work["order_month"].astype(str)
        fc_work["forecast_revenue"] = _safe_num(fc_work["forecast_revenue"]).fillna(0.0)
        has_ci = {"ci_low", "ci_high"}.issubset(fc_work.columns)
        if has_ci:
            fc_work["ci_low"] = _safe_num(fc_work["ci_low"]).fillna(fc_work["forecast_revenue"])
            fc_work["ci_high"] = _safe_num(fc_work["ci_high"]).fillna(fc_work["forecast_revenue"])

        bridge_x = [str(monthly_df["order_month"].iloc[-1])] + fc_work["order_month"].tolist()
        bridge_y = [float(monthly_df["net_product_revenue"].iloc[-1])] + fc_work["forecast_revenue"].tolist()

        if has_ci:
            fig_trend.add_trace(
                go.Scatter(
                    x=fc_work["order_month"].tolist() + fc_work["order_month"].tolist()[::-1],
                    y=fc_work["ci_high"].tolist() + fc_work["ci_low"].tolist()[::-1],
                    fill="toself",
                    fillcolor="rgba(86, 184, 138, 0.16)" if dark_mode else "rgba(46, 125, 91, 0.12)",
                    line=dict(color="rgba(0,0,0,0)"),
                    name="Rentang Proyeksi",
                    hoverinfo="skip",
                )
            )
        fig_trend.add_trace(
            go.Scatter(
                x=bridge_x,
                y=bridge_y,
                name="Proyeksi 6 Bulan",
                mode="lines+markers",
                line=dict(color=pal["accent"], width=2.5, dash="dash"),
                marker=dict(size=6, symbol="diamond", color=pal["accent"]),
                hovertemplate="Proyeksi: Rp %{y:,.0f}<extra></extra>",
            )
        )

    fig_trend.update_layout(yaxis_title="Pendapatan Bersih (Rp)", xaxis_title="Bulan", xaxis_type="category")
    fig_trend = apply_kriyatrack_plotly_theme(
        fig_trend,
        hovermode="x unified",
        dark_mode=dark_mode,
        height=390,
        legend_pos="bottom",
        bottom_margin=78,
    )
    render_plotly(fig_trend, key=f"kt_trend_{theme_tag}")
    st.caption(f"Sumber proyeksi: {fc_source}")

    c_left, c_right = st.columns([1.3, 1])
    with c_left:
        mark_layout_row("kt-chart-pair")
        cat_monthly = (
            df_filtered.groupby(["order_month", "category"], as_index=False)["net_product_revenue"]
            .sum()
            .sort_values("order_month")
        )
        month_totals = cat_monthly.groupby("order_month")["net_product_revenue"].sum()
        cat_use_jt = (not month_totals.empty) and (float(month_totals.max()) >= 1_000_000)

        fig_cat = go.Figure()
        for cat in sorted(cat_monthly["category"].unique().tolist()):
            sub = cat_monthly[cat_monthly["category"] == cat]
            y_cat = (sub["net_product_revenue"] / 1_000_000.0) if cat_use_jt else sub["net_product_revenue"]
            fig_cat.add_trace(
                go.Bar(
                    x=sub["order_month"].astype(str),
                    y=y_cat,
                    customdata=sub["net_product_revenue"],
                    name=cat,
                    marker=dict(line=dict(width=0.6, color=pal["surface"])),
                    hovertemplate="%{fullData.name}: Rp %{customdata:,.0f}<extra></extra>",
                )
            )
        fig_cat.update_layout(
            barmode="stack",
            title="Komposisi Pendapatan per Kategori",
            yaxis_title="Pendapatan (Rp Juta)" if cat_use_jt else "Pendapatan (Rp)",
            xaxis_type="category",
        )
        fig_cat = apply_kriyatrack_plotly_theme(
            fig_cat,
            hovermode="x unified",
            dark_mode=dark_mode,
            height=410,
            legend_pos="bottom",
            bottom_margin=116,
        )
        render_plotly(fig_cat, key=f"kt_cat_{theme_tag}")

    with c_right:
        fig_ord = go.Figure(
            go.Bar(
                x=monthly_df["order_month"].astype(str),
                y=monthly_df["orders"],
                name="Pesanan Unik",
                marker_color=pal["secondary"],
                hovertemplate="Pesanan: %{y:,}<extra></extra>",
            )
        )
        fig_ord.update_layout(
            title="Volume Pesanan Bulanan",
            yaxis_title="Jumlah Order",
            xaxis_type="category",
        )
        fig_ord = apply_kriyatrack_plotly_theme(
            fig_ord,
            hovermode="x unified",
            dark_mode=dark_mode,
            height=410,
        )
        render_plotly(fig_ord, key=f"kt_ord_{theme_tag}")

    st.download_button(
        "Unduh Ringkasan Tren Bulanan (CSV)",
        data=monthly_df.to_csv(index=False).encode("utf-8"),
        file_name="kriyatrack_tren_bulanan.csv",
        mime="text/csv",
    )


# ================= TAB 2: Produk Terlaris & Prioritas Stok =================
elif active_tab == TAB_PRODUCT:
    unit_label = "Produk" if show_product_name else "SKU Induk"
    render_section_header(
        f"Analisis Pareto 80/20 & Prioritas Stok ({unit_label})",
        "Identifikasi kontributor utama omzet serta efektivitas diskon. Gunakan tombol di kanan atas untuk beralih antara Nama Produk & SKU Induk.",
        icon_name="inventory_box",
        dark_mode=dark_mode,
    )

    pareto_df = _cached_pareto(df_filtered).copy()
    if not pareto_df.empty:
        if "product_name" not in pareto_df.columns:
            pareto_df["product_name"] = pareto_df["SKU Induk"].astype(str).map(lambda s: sku_to_name.get(s, s))
        else:
            p_nm = pareto_df["product_name"].fillna("").astype(str)
            pareto_df["product_name"] = p_nm.where(
                p_nm.str.strip() != "",
                pareto_df["SKU Induk"].astype(str).map(lambda s: sku_to_name.get(s, s)),
            )

    top_pareto = pareto_df.head(15).copy()

    p1, p2 = st.columns([1.35, 1])
    with p1:
        mark_layout_row("kt-chart-pair-wide")
        if top_pareto.empty:
            st.info(f"Tidak ada data {unit_label.lower()} untuk ditampilkan pada grafik Pareto.")
        else:
            full_labels = (
                top_pareto["product_name"].astype(str).tolist()
                if show_product_name
                else top_pareto["SKU Induk"].astype(str).tolist()
            )
            sku_ids = top_pareto["SKU Induk"].astype(str).tolist()
            axis_labels = (
                make_unique_axis_labels(full_labels, sku_ids, max_len=18)
                if show_product_name
                else sku_ids
            )
            top_pareto["_axis_label"] = axis_labels
            max_rev = float(top_pareto["revenue"].fillna(0.0).max())
            use_jt = max_rev >= 1_000_000
            top_pareto["_y_rev"] = (
                (top_pareto["revenue"].fillna(0.0) / 1_000_000.0) if use_jt else top_pareto["revenue"].fillna(0.0)
            )
            top_pareto["_label"] = top_pareto["revenue"].fillna(0.0).apply(fmt_rupiah_short)

            is_priority = top_pareto["cum_pct"].shift(1, fill_value=0.0) < 80.0
            prio_df = top_pareto[is_priority]
            supp_df = top_pareto[~is_priority]

            muted_bar = "#3B594C" if dark_mode else "#A8C3B5"
            chart_text = "#C3D6CC" if dark_mode else "#3C5549"

            cum_text_pos = [
                "bottom center" if (62.0 <= float(v) < 80.0) else "top center"
                for v in top_pareto["cum_pct"].fillna(0.0)
            ]
            show_bar_labels = len(top_pareto) <= 12

            def _pareto_cd(sub_df: pd.DataFrame) -> list[list]:
                return [
                    [float(r) if pd.notna(r) else 0.0, str(n), str(s)]
                    for r, n, s in zip(sub_df["revenue"], sub_df["product_name"], sub_df["SKU Induk"])
                ]

            fig_pareto = make_subplots(
                rows=2,
                cols=1,
                shared_xaxes=True,
                vertical_spacing=0.10,
                row_heights=[0.35, 0.65],
            )

            fig_pareto.add_trace(
                go.Scatter(
                    x=top_pareto["_axis_label"],
                    y=top_pareto["cum_pct"].fillna(0.0),
                    customdata=_pareto_cd(top_pareto),
                    name="Kumulatif Omzet (%)",
                    mode="lines+markers+text",
                    line=dict(color=pal["accent"], width=2.5),
                    marker=dict(size=7, color=pal["accent"]),
                    text=[f"{float(v):.0f}%" for v in top_pareto["cum_pct"].fillna(0.0)],
                    textposition=cum_text_pos,
                    textfont=dict(size=9.5, color=chart_text),
                    cliponaxis=False,
                    hovertemplate="<b>%{customdata[1]}</b><br>SKU: %{customdata[2]}<br>Kumulatif: %{y:.1f}%<extra></extra>",
                ),
                row=1,
                col=1,
            )
            fig_pareto.add_hline(
                y=80,
                row=1,
                col=1,
                line_dash="dot",
                line_width=1.6,
                line_color=pal["warning"],
                annotation_text="Target 80%",
                annotation_position="top left",
                annotation_font=dict(size=10, color=pal["warning"]),
            )

            if not prio_df.empty:
                fig_pareto.add_trace(
                    go.Bar(
                        x=prio_df["_axis_label"],
                        y=prio_df["_y_rev"],
                        customdata=_pareto_cd(prio_df),
                        name="Prioritas Utama (≤80%)",
                        marker_color=pal["primary"],
                        text=prio_df["_label"] if show_bar_labels else None,
                        textposition="outside",
                        textfont=dict(size=9.5, color=chart_text),
                        cliponaxis=False,
                        hovertemplate="<b>%{customdata[1]}</b><br>SKU: %{customdata[2]}<br>Omzet: Rp %{customdata[0]:,.0f}<extra></extra>",
                    ),
                    row=2,
                    col=1,
                )
            if not supp_df.empty:
                fig_pareto.add_trace(
                    go.Bar(
                        x=supp_df["_axis_label"],
                        y=supp_df["_y_rev"],
                        customdata=_pareto_cd(supp_df),
                        name="Pendukung (>80%)",
                        marker_color=muted_bar,
                        text=supp_df["_label"] if show_bar_labels else None,
                        textposition="outside",
                        textfont=dict(size=9.5, color=chart_text),
                        cliponaxis=False,
                        hovertemplate="<b>%{customdata[1]}</b><br>SKU: %{customdata[2]}<br>Omzet: Rp %{customdata[0]:,.0f}<extra></extra>",
                    ),
                    row=2,
                    col=1,
                )

            fig_pareto.update_layout(
                title=f"Analisis Pareto {unit_label} (Top {len(top_pareto)})",
                barmode="overlay",
            )
            fig_pareto = apply_kriyatrack_plotly_theme(
                fig_pareto,
                hovermode="x unified",
                dark_mode=dark_mode,
                height=510 if show_product_name else 490,
                legend_pos="bottom",
                bottom_margin=144 if show_product_name else 128,
            )
            fig_pareto.update_yaxes(
                title_text="Kumulatif",
                range=[0, 130],
                tickvals=[0, 50, 80, 100],
                ticktext=["0%", "50%", "80%", "100%"],
                showgrid=True,
                row=1,
                col=1,
            )
            fig_pareto.update_yaxes(
                title_text="Omzet (Rp Juta)" if use_jt else "Omzet (Rp)",
                range=[0, max(float(top_pareto["_y_rev"].fillna(0.0).max()) * 1.25, 1.0)],
                showgrid=True,
                row=2,
                col=1,
            )
            fig_pareto.update_xaxes(
                categoryorder="array",
                categoryarray=axis_labels,
                showticklabels=False,
                row=1,
                col=1,
            )
            fig_pareto.update_xaxes(
                categoryorder="array",
                categoryarray=axis_labels,
                tickangle=-35 if len(axis_labels) > 4 else 0,
                row=2,
                col=1,
            )
            render_plotly(fig_pareto, key=f"kt_pareto_{theme_tag}_{label_tag}")

            all_prio_mask = pareto_df["cum_pct"].shift(1, fill_value=0.0) < 80.0
            n_prio = int(all_prio_mask.sum())
            cum_prio = float(pareto_df.loc[all_prio_mask, "cum_pct"].max()) if n_prio > 0 else 0.0
            st.caption(
                f"Ringkasan 80/20: {n_prio} dari {len(pareto_df)} {unit_label.lower()} "
                f"({n_prio / max(len(pareto_df), 1) * 100:.0f}%) sudah menyumbang {cum_prio:.1f}% total omzet — "
                f"fokuskan stok utama pada batang berwarna tegas."
            )

    with p2:
        if pareto_df.empty:
            st.info(f"Tidak ada data Top 10 {unit_label.lower()}.")
        else:
            top_h = pareto_df.head(10).iloc[::-1].copy()
            h_full = (
                top_h["product_name"].astype(str).tolist()
                if show_product_name
                else top_h["SKU Induk"].astype(str).tolist()
            )
            h_axis = (
                make_unique_axis_labels(h_full, top_h["SKU Induk"].astype(str).tolist(), max_len=28)
                if show_product_name
                else top_h["SKU Induk"].astype(str).tolist()
            )
            h_cd = [[str(n), str(s)] for n, s in zip(top_h["product_name"], top_h["SKU Induk"])]
            fig_top_h = go.Figure(
                go.Bar(
                    y=h_axis,
                    x=top_h["qty"],
                    customdata=h_cd,
                    orientation="h",
                    marker_color=pal["primary"],
                    name="Unit Terjual",
                    hovertemplate="<b>%{customdata[0]}</b><br>SKU: %{customdata[1]}<br>Terjual: %{x:,} unit<extra></extra>",
                )
            )
            fig_top_h.update_layout(
                title=f"Top 10 {unit_label} Berdasarkan Unit Terjual",
                xaxis_title="Unit Terjual",
            )
            fig_top_h = apply_kriyatrack_plotly_theme(
                fig_top_h,
                hovermode="y unified",
                dark_mode=dark_mode,
                height=510 if show_product_name else 490,
            )
            fig_top_h.update_yaxes(categoryorder="array", categoryarray=h_axis)
            render_plotly(fig_top_h, key=f"kt_top_h_{theme_tag}_{label_tag}")

    disc_df = df_filtered.copy()
    disc_rate = _safe_num(disc_df["discount_rate"], allow_thousands_dot=False).fillna(0.0).clip(lower=0.0)
    disc_pct = (disc_rate if (not disc_rate.empty and float(disc_rate.max()) > 1.0) else disc_rate * 100.0).clip(upper=100.0)
    disc_df["disc_band"] = pd.cut(
        disc_pct,
        bins=[-0.01, 0.01, 5.0, 10.0, 15.0, 100.01],
        labels=["Tanpa Diskon", "1–5%", "6–10%", "11–15%", ">15%"],
    )
    disc_summary = (
        disc_df.groupby("disc_band", observed=False, as_index=False)
        .agg(orders=("order_id", "nunique"), avg_rev=("net_product_revenue", "mean"), total_rev=("net_product_revenue", "sum"))
    )
    fig_disc = go.Figure(
        go.Bar(
            x=disc_summary["disc_band"].astype(str),
            y=disc_summary["total_rev"],
            marker_color=pal["accent"],
            name="Total Pendapatan",
            hovertemplate="Total: Rp %{y:,.0f}<extra></extra>",
        )
    )
    fig_disc.update_layout(title="Efektivitas Tingkat Diskon terhadap Pendapatan", yaxis_title="Total Pendapatan (Rp)")
    fig_disc = apply_kriyatrack_plotly_theme(fig_disc, hovermode="x unified", dark_mode=dark_mode, height=320)
    render_plotly(fig_disc, key=f"kt_disc_{theme_tag}")

    if not pareto_df.empty:
        pareto_table = pareto_df.assign(
            revenue=pareto_df["revenue"].round(0),
            share_pct=pareto_df["share_pct"].round(2),
            cum_pct=pareto_df["cum_pct"].round(2),
            avg_discount=(pareto_df["avg_discount"] * 100.0).round(1),
        ).rename(
            columns={
                "product_name": "Nama Produk",
                "category": "Kategori",
                "revenue": "Omzet (Rp)",
                "qty": "Unit",
                "orders": "Order",
                "share_pct": "Porsi (%)",
                "cum_pct": "Kumulatif (%)",
                "avg_discount": "Rata-rata Diskon (%)",
                "kelas_pareto": "Prioritas Stok",
            }
        )
        pref_order = (
            ["Nama Produk", "SKU Induk", "Kategori", "Omzet (Rp)", "Unit", "Order", "Porsi (%)", "Kumulatif (%)", "Rata-rata Diskon (%)", "Prioritas Stok"]
            if show_product_name
            else ["SKU Induk", "Nama Produk", "Kategori", "Omzet (Rp)", "Unit", "Order", "Porsi (%)", "Kumulatif (%)", "Rata-rata Diskon (%)", "Prioritas Stok"]
        )
        ordered_cols = [c for c in pref_order if c in pareto_table.columns] + [c for c in pareto_table.columns if c not in pref_order]
        st.dataframe(pareto_table[ordered_cols], use_container_width=True, hide_index=True)


# ================= TAB 3: Paket Bundling & Rekomendasi =====================
elif active_tab == TAB_BUNDLE:
    unit_label = "Nama Produk" if show_product_name else "SKU Induk"
    render_section_header(
        "Pola Belanja Pelanggan & Simulator Paket Bundling",
        f"Kenali tipe keranjang belanja pelanggan dan temukan pasangan produk yang paling cocok dijual sepaket. Tampilan aktif: {unit_label}.",
        icon_name="sparkles",
        dark_mode=dark_mode,
    )

    personas = _cached_personas(df_filtered).copy()
    if not personas.empty:
        personas["persona_label"] = personas["persona"].apply(friendly_persona_name)

    pc1, pc2 = st.columns([1.1, 1.1])
    with pc1:
        mark_layout_row("kt-chart-pair")
        if personas.empty:
            st.info("Belum ada data tipe keranjang belanja pada filter saat ini.")
        else:
            fig_pers = go.Figure(
                go.Bar(
                    y=personas["persona_label"].iloc[::-1],
                    x=personas["orders"].iloc[::-1],
                    orientation="h",
                    marker_color=pal["secondary"],
                    name="Jumlah Pesanan",
                    hovertemplate="%{y}<br>Jumlah: %{x:,} pesanan<extra></extra>",
                )
            )
            fig_pers.update_layout(
                title="Distribusi Tipe Keranjang Belanja",
                xaxis_title="Jumlah Pesanan",
            )
            fig_pers = apply_kriyatrack_plotly_theme(
                fig_pers,
                hovermode="y unified",
                dark_mode=dark_mode,
                height=330,
            )
            render_plotly(fig_pers, key=f"kt_pers_{theme_tag}")

    with pc2:
        st.markdown(
            f'<div class="kt-info-card" style="padding:10px 14px;margin-bottom:8px;color:{pal["text"]};">'
            f'<b>Rata-rata Nilai Belanja per Tipe Pelanggan</b></div>',
            unsafe_allow_html=True,
        )
        if personas.empty:
            st.caption("Tidak ada ringkasan tipe belanja tersedia.")
        else:
            for _, prow in personas.iterrows():
                orders_str = fmt_int(prow["orders"])
                p_name = html.escape(str(prow["persona_label"]))
                p_share = float(prow["share_pct"])
                p_val = fmt_rupiah(float(prow["avg_value"]))
                card_html = (
                    f'<div class="kt-info-card" style="padding:10px 14px;margin-bottom:8px;'
                    f'display:flex;flex-wrap:wrap;gap:6px 12px;justify-content:space-between;align-items:center;">'
                    f'<div style="min-width:140px;flex:1;">'
                    f'<div style="font-weight:600;font-size:0.86rem;color:{pal["text"]};">{p_name}</div>'
                    f'<div style="font-size:0.76rem;color:{pal["text_muted"]};">{orders_str} pesanan ({p_share:.1f}%)</div></div>'
                    f'<div style="font-weight:700;color:{pal["primary"]};font-size:0.90rem;white-space:nowrap;">{p_val}</div>'
                    f'</div>'
                )
                st.markdown(card_html, unsafe_allow_html=True)

    st.markdown("<div style='height:12px'></div>", unsafe_allow_html=True)
    render_section_header(
        "Peta Rekomendasi Paket Bundling",
        "Atur batas di bawah untuk menyaring pasangan produk yang paling sering dibeli bersama sebagai paket bundling.",
        icon_name="bar_chart",
        dark_mode=dark_mode,
    )

    diag = _compute_basket_diagnostics(df_filtered)
    base_rules = _cached_rules(df_filtered, ext_rules, min_lift=1.0)
    if ext_rules is not None and not ext_rules.empty:
        rule_source_desc = ext_rules_label
    else:
        rule_source_desc = "Riwayat pembelian bersamaan dalam 1 pesanan"

    if base_rules.empty:
        fallback_modes = [
            ("buyer_po", "Riwayat belanja pelanggan per sesi Open PO"),
            ("buyer_month", "Riwayat belanja pelanggan dalam bulan yang sama"),
            ("buyer", "Riwayat belanja keseluruhan per pelanggan"),
        ]
        for mode_key, mode_label in fallback_modes:
            cand_rules = _cached_fallback_rules(df_filtered, basket_mode=mode_key, min_lift=1.0)
            if not cand_rules.empty:
                base_rules = cand_rules
                rule_source_desc = mode_label
                break

    if "min_lift_slider" not in st.session_state:
        st.session_state["min_lift_slider"] = 1.0
    else:
        st.session_state["min_lift_slider"] = min(max(float(st.session_state["min_lift_slider"]), 1.0), 5.0)

    if "min_support_slider" not in st.session_state:
        st.session_state["min_support_slider"] = 0.5
    else:
        st.session_state["min_support_slider"] = min(max(float(st.session_state["min_support_slider"]), 0.0), 20.0)

    rc1, rc2 = st.columns(2)
    with rc1:
        mark_layout_row("kt-ctrl-row")
        min_lift_val = st.slider(
            "Minimal Kekuatan Pasangan (x)",
            min_value=1.0,
            max_value=5.0,
            step=0.1,
            key="min_lift_slider",
            help="Semakin tinggi nilainya, semakin kuat kedua produk memang sering dibeli bersamaan (bukan sekadar kebetulan).",
        )
    with rc2:
        min_sup_pct = st.slider(
            "Minimal Frekuensi Dibeli Bareng (%)",
            min_value=0.0,
            max_value=20.0,
            step=0.1,
            key="min_support_slider",
            help="Seberapa sering pasangan produk ini muncul dari seluruh transaksi atau pelanggan yang dianalisis.",
        )

    st.caption(
        f"Dasar analisis: {rule_source_desc} · "
        f"Pesanan isi >1 produk: {fmt_int(diag['multi_orders'])} dari {fmt_int(diag['orders'])} · "
        f"Pelanggan yang membeli >1 jenis produk: {fmt_int(diag['multi_buyers'])} dari {fmt_int(diag['buyers'])}"
    )

    rules_filtered = filter_association_rules(
        base_rules,
        filters=filters,
        name_lookup_to_sku=name_lookup_to_sku,
        min_lift=min_lift_val,
        min_support=min_sup_pct / 100.0,
    )

    if base_rules.empty:
        st.info(
            "Belum ditemukan pasangan produk yang cukup sering dibeli bersama pada filter saat ini. "
            "Coba perlebar filter di sidebar atau unggah file data pasangan produk lewat sidebar."
        )
    elif rules_filtered.empty:
        candidate_lift = max(1.0, min(5.0, math.floor(float(base_rules["lift"].max()) * 10.0) / 10.0))
        sup_valid = (
            pd.to_numeric(base_rules["support"], errors="coerce").dropna()
            if "support" in base_rules.columns
            else pd.Series(dtype=float)
        )
        candidate_sup_pct = (
            max(0.0, min(20.0, math.floor(float(sup_valid.quantile(0.25)) * 1000.0) / 10.0))
            if not sup_valid.empty
            else 0.0
        )
        st.warning(
            "Belum ada pasangan produk yang memenuhi batas filter saat ini (atau filter produk di sidebar terlalu spesifik)."
        )
        st.button(
            "Sesuaikan Batas Otomatis",
            key="auto_threshold_btn",
            on_click=_apply_auto_thresholds,
            args=(candidate_lift, candidate_sup_pct),
        )
    else:
        r_plot = rules_filtered.head(80).copy()
        r_plot["_sup_pct"] = pd.to_numeric(r_plot["support"], errors="coerce").fillna(0.0) * 100.0
        r_plot["_conf_pct"] = pd.to_numeric(r_plot["confidence"], errors="coerce").fillna(0.0) * 100.0
        r_plot["_lift"] = pd.to_numeric(r_plot["lift"], errors="coerce").fillna(1.0)
        r_plot["_ant_lbl"] = r_plot["antecedents"].apply(
            lambda v: resolve_item_label(v, sku_to_name, name_lookup_to_sku, show_product_name)
        )
        r_plot["_con_lbl"] = r_plot["consequents"].apply(
            lambda v: resolve_item_label(v, sku_to_name, name_lookup_to_sku, show_product_name)
        )
        r_plot["_pair"] = r_plot["_ant_lbl"] + " → " + r_plot["_con_lbl"]
        max_lift = max(float(r_plot["_lift"].max()), 1.0)
        marker_sizes = (r_plot["_lift"] / max_lift * 26.0).clip(lower=10.0, upper=34.0)
        rules_cd = [
            [str(a), str(b), float(lv), float(sp), float(cf)]
            for a, b, lv, sp, cf in zip(
                r_plot["_ant_lbl"],
                r_plot["_con_lbl"],
                r_plot["_lift"],
                r_plot["_sup_pct"],
                r_plot["_conf_pct"],
            )
        ]
        colorscale = (
            [[0.0, "#1F4D3A"], [0.5, "#56B88A"], [1.0, "#9BE2BE"]]
            if dark_mode
            else [[0.0, "#8FC7AA"], [0.5, "#2E7D5B"], [1.0, "#173324"]]
        )

        fig_rules = go.Figure(
            go.Scatter(
                x=r_plot["_sup_pct"],
                y=r_plot["_conf_pct"],
                mode="markers",
                text=r_plot["_pair"],
                customdata=rules_cd,
                marker=dict(
                    size=marker_sizes,
                    color=r_plot["_lift"],
                    colorscale=colorscale,
                    showscale=True,
                    colorbar=dict(title="Kekuatan<br>Pasangan (x)", tickfont=dict(color=pal["text_muted"])),
                    line=dict(width=1, color=pal["surface"]),
                    opacity=0.88,
                ),
                hovertemplate=(
                    "<b>Jika beli %{customdata[0]} → Tawarkan %{customdata[1]}</b><br>"
                    "Kekuatan Pasangan: %{customdata[2]:.2f}x<br>"
                    "Frekuensi Dibeli Bareng: %{customdata[3]:.2f}%<br>"
                    "Peluang Ikut Dibeli: %{customdata[4]:.1f}%<extra></extra>"
                ),
                name="Rekomendasi Paket",
            )
        )
        fig_rules.update_layout(
            title=f"Sebaran Peluang Paket Bundling ({len(rules_filtered)} rekomendasi ditemukan)",
            xaxis_title="Frekuensi Dibeli Bareng (%)",
            yaxis_title="Peluang Ikut Dibeli (%)",
        )
        fig_rules = apply_kriyatrack_plotly_theme(
            fig_rules,
            hovermode="closest",
            dark_mode=dark_mode,
            height=380,
        )
        render_plotly(fig_rules, key=f"kt_rules_{theme_tag}_{label_tag}")

        if pd.to_numeric(rules_filtered["support"], errors="coerce").isna().all():
            st.caption("Catatan: Data frekuensi dibeli bareng tidak tersedia di file sumber sehingga sumbu mendatar tampil 0%.")

        rules_table = pd.DataFrame(
            {
                "Jika Pelanggan Membeli": rules_filtered["antecedents"].apply(
                    lambda v: resolve_item_label(v, sku_to_name, name_lookup_to_sku, show_product_name)
                ),
                "Tawarkan Juga (Bundling)": rules_filtered["consequents"].apply(
                    lambda v: resolve_item_label(v, sku_to_name, name_lookup_to_sku, show_product_name)
                ),
                "Frekuensi Dibeli Bareng (%)": (pd.to_numeric(rules_filtered["support"], errors="coerce") * 100.0).round(2),
                "Peluang Ikut Dibeli (%)": (pd.to_numeric(rules_filtered["confidence"], errors="coerce") * 100.0).round(1),
                "Kekuatan Pasangan (x)": pd.to_numeric(rules_filtered["lift"], errors="coerce").round(2),
            }
        )
        st.dataframe(rules_table, use_container_width=True, hide_index=True)
        st.download_button(
            "Unduh Rekomendasi Paket Bundling (CSV)",
            data=rules_table.to_csv(index=False).encode("utf-8"),
            file_name="kriyatrack_rekomendasi_bundling.csv",
            mime="text/csv",
        )

    st.markdown("<div style='height:14px'></div>", unsafe_allow_html=True)
    render_section_header(
        "Simulator Rekomendasi Produk & Personal",
        "Simulasikan penawaran paket dari satu produk pilihan atau cek rekomendasi personal untuk pelanggan tertentu.",
        icon_name="users",
        dark_mode=dark_mode,
    )

    sim_mode = st.radio(
        "Mode Simulator Rekomendasi",
        options=["Berdasarkan Produk", "Rekomendasi Personal Pembeli"],
        horizontal=True,
        label_visibility="collapsed",
        key="sim_rec_mode",
    )

    if sim_mode == "Berdasarkan Produk":
        prod_opts = sorted(df_filtered["SKU Induk"].dropna().astype(str).unique().tolist())
        if show_product_name:
            prod_opts = sorted(prod_opts, key=lambda s: sku_to_option_label.get(s, s).lower())
        if "sim_sku_select" in st.session_state and st.session_state["sim_sku_select"] not in prod_opts:
            del st.session_state["sim_sku_select"]
        chosen_sku = st.selectbox(
            f"Pilih {unit_label} Utama",
            options=prod_opts,
            format_func=(lambda s: sku_to_option_label.get(s, s)) if show_product_name else str,
            key="sim_sku_select",
        )
        if chosen_sku:
            matches: list[dict] = []
            c_low = str(chosen_sku).strip().lower()
            if not base_rules.empty:
                for _, rr in base_rules.iterrows():
                    ants = [token_to_sku(t, name_lookup_to_sku) for t in _split_item_tokens(rr["antecedents"])]
                    cons = [token_to_sku(t, name_lookup_to_sku) for t in _split_item_tokens(rr["consequents"])]
                    if c_low in {a.lower() for a in ants}:
                        for cs in cons:
                            if cs.lower() != c_low:
                                matches.append(
                                    {
                                        "sku": cs,
                                        "lift": float(rr["lift"]) if pd.notna(rr["lift"]) else 0.0,
                                        "conf": float(rr["confidence"]) if pd.notna(rr["confidence"]) else None,
                                        "sup": float(rr["support"]) if pd.notna(rr["support"]) else None,
                                    }
                                )
            seen_m: set[str] = set()
            uniq_matches: list[dict] = []
            for m in sorted(matches, key=lambda x: (x["lift"], x["conf"] or 0.0), reverse=True):
                kl = m["sku"].lower()
                if kl not in seen_m:
                    seen_m.add(kl)
                    uniq_matches.append(m)
            uniq_matches = uniq_matches[:5]

            if not uniq_matches:
                st.info("Belum ada pasangan beli bareng khusus untuk produk ini pada filter aktif. Menampilkan produk terlaris alternatif.")
                pop_alt = (
                    df_filtered[df_filtered["SKU Induk"].astype(str).str.lower() != c_low]
                    .groupby("SKU Induk", as_index=False)["quantity"]
                    .sum()
                    .sort_values("quantity", ascending=False)
                    .head(5)
                )
                for _, ar in pop_alt.iterrows():
                    lbl = resolve_item_label(ar["SKU Induk"], sku_to_name, name_lookup_to_sku, show_product_name)
                    alt_html = (
                        f'<div class="kt-info-card" style="padding:10px 14px;margin-bottom:8px;'
                        f'display:flex;flex-wrap:wrap;gap:6px 12px;justify-content:space-between;align-items:center;">'
                        f'<div style="font-weight:600;color:{pal["text"]};">{html.escape(lbl)}</div>'
                        f'<span class="kt-chip">Populer · {fmt_int(ar["quantity"])} unit</span></div>'
                    )
                    st.markdown(alt_html, unsafe_allow_html=True)
            else:
                for idx, m in enumerate(uniq_matches, start=1):
                    lbl = resolve_item_label(m["sku"], sku_to_name, name_lookup_to_sku, show_product_name)
                    conf_txt = f"Peluang {m['conf'] * 100:.1f}%" if m["conf"] is not None else "Peluang -"
                    sup_txt = f"Frekuensi {m['sup'] * 100:.2f}%" if m["sup"] is not None else ""
                    chips = (
                        f'<span class="kt-chip">Kekuatan {m["lift"]:.2f}x</span> '
                        f'<span class="kt-chip">{conf_txt}</span>'
                    )
                    if sup_txt:
                        chips += f' <span class="kt-chip">{sup_txt}</span>'
                    rec_html = (
                        f'<div class="kt-info-card" style="padding:10px 14px;margin-bottom:8px;'
                        f'display:flex;flex-wrap:wrap;gap:6px 12px;justify-content:space-between;align-items:center;">'
                        f'<div style="font-weight:600;color:{pal["text"]};">{idx}. {html.escape(lbl)}</div>'
                        f'<div style="display:flex;flex-wrap:wrap;gap:6px;">{chips}</div></div>'
                    )
                    st.markdown(rec_html, unsafe_allow_html=True)

    else:
        buyer_stats = (
            df_filtered.groupby("buyer_id", as_index=False)
            .agg(orders=("order_id", "nunique"), spend=("net_product_revenue", "sum"))
            .sort_values(["orders", "spend"], ascending=False)
        )
        buyer_opts = buyer_stats["buyer_id"].astype(str).tolist()
        if not buyer_opts:
            st.info("Belum ada data pelanggan pada filter saat ini.")
        else:
            if "sim_buyer_select" in st.session_state and st.session_state["sim_buyer_select"] not in buyer_opts:
                del st.session_state["sim_buyer_select"]
            chosen_buyer = st.selectbox(
                "Pilih Pelanggan (diurutkan dari frekuensi pesanan tertinggi)",
                options=buyer_opts,
                key="sim_buyer_select",
            )
            hist_df, recs = compute_personal_recommendations(
                df_filtered,
                base_rules,
                chosen_buyer,
                name_lookup_to_sku=name_lookup_to_sku,
                top_k=5,
            )
            bc1, bc2 = st.columns([1, 1.2])
            with bc1:
                mark_layout_row("kt-chart-pair")
                st.markdown(
                    f'<div class="kt-info-card" style="padding:10px 14px;margin-bottom:8px;color:{pal["text"]};">'
                    f'<b>Riwayat Belanja ({fmt_int(len(hist_df))} {unit_label.lower()} berbeda)</b></div>',
                    unsafe_allow_html=True,
                )
                for _, hr in hist_df.head(8).iterrows():
                    h_lbl = resolve_item_label(hr["SKU Induk"], sku_to_name, name_lookup_to_sku, show_product_name)
                    hist_html = (
                        f'<div class="kt-info-card" style="padding:9px 12px;margin-bottom:6px;'
                        f'display:flex;flex-wrap:wrap;gap:6px 10px;justify-content:space-between;align-items:center;">'
                        f'<div style="font-size:0.84rem;font-weight:600;color:{pal["text"]};">{html.escape(h_lbl)}</div>'
                        f'<span class="kt-chip">{fmt_int(hr["qty"])} unit · {fmt_rupiah_short(float(hr["spend"]))}</span></div>'
                    )
                    st.markdown(hist_html, unsafe_allow_html=True)
            with bc2:
                st.markdown(
                    f'<div class="kt-info-card" style="padding:10px 14px;margin-bottom:8px;color:{pal["text"]};">'
                    f'<b>Top {len(recs)} Rekomendasi Berikutnya</b></div>',
                    unsafe_allow_html=True,
                )
                if not recs:
                    st.caption("Tidak ada rekomendasi produk baru untuk pelanggan ini.")
                else:
                    for idx, r in enumerate(recs, start=1):
                        r_lbl = resolve_item_label(r["sku"], sku_to_name, name_lookup_to_sku, show_product_name)
                        meta_parts = [f'<span class="kt-chip">{html.escape(r["source"])}</span>']
                        if r["lift"] is not None:
                            meta_parts.append(f'<span class="kt-chip">Kekuatan {r["lift"]:.2f}x</span>')
                        if r["confidence"] is not None:
                            meta_parts.append(f'<span class="kt-chip">Peluang {r["confidence"] * 100:.1f}%</span>')
                        if r["interaction_score"] is not None:
                            meta_parts.append(f'<span class="kt-chip">Skor {r["interaction_score"]:.1f}</span>')
                        trigger_note = ""
                        if r["trigger_skus"]:
                            t_lbl = resolve_item_label(r["trigger_skus"], sku_to_name, name_lookup_to_sku, show_product_name)
                            trigger_note = (
                                f'<div style="font-size:0.74rem;color:{pal["text_muted"]};margin-top:2px;">'
                                f'Karena pernah beli: {html.escape(t_lbl)}</div>'
                            )
                        card_html = (
                            f'<div class="kt-info-card" style="padding:10px 12px;margin-bottom:6px;">'
                            f'<div style="display:flex;flex-wrap:wrap;gap:6px 10px;justify-content:space-between;align-items:center;">'
                            f'<div style="font-size:0.85rem;font-weight:600;color:{pal["text"]};">{idx}. {html.escape(r_lbl)}</div>'
                            f'<div style="display:flex;flex-wrap:wrap;gap:4px;">{" ".join(meta_parts)}</div></div>'
                            f'{trigger_note}</div>'
                        )
                        st.markdown(card_html, unsafe_allow_html=True)


# ================= TAB 4: Status PO & Pengiriman ===========================
elif active_tab == TAB_PO:
    render_section_header(
        "Ringkasan Sesi Open PO & Distribusi Pengiriman",
        "Pantau performa setiap gelombang PO, status penyelesaian pesanan, serta sebaran kurir atau wilayah tujuan.",
        icon_name="shopping_bag",
        dark_mode=dark_mode,
    )

    po_series, po_source_col = _resolve_po_session_series(df_filtered)
    po_work = df_filtered.assign(_po_session=po_series)

    status_col = find_col(po_work, ["order_status", "Status Pesanan", "status", "status_pesanan", "fulfillment_status"])
    courier_col = find_col(po_work, ["courier", "Opsi Pengiriman", "jasa_kirim", "shipping_provider", "ekspedisi", "kurir"])
    city_col = find_col(po_work, ["city", "Kota/Kabupaten", "kota", "recipient_city", "shipping_city", "kabupaten"])
    prov_col = find_col(po_work, ["province", "Provinsi", "provinsi", "shipping_province", "state"])

    po_summary = (
        po_work.groupby("_po_session", as_index=False)
        .agg(
            orders=("order_id", "nunique"),
            buyers=("buyer_id", "nunique"),
            qty=("quantity", "sum"),
            revenue=("net_product_revenue", "sum"),
        )
    )
    po_summary["_sort_key"] = po_summary["_po_session"].astype(str).apply(_natural_po_key)
    po_summary = po_summary.sort_values("_sort_key").drop(columns=["_sort_key"]).reset_index(drop=True)
    po_summary["aov"] = po_summary.apply(
        lambda r: (float(r["revenue"]) / float(r["orders"])) if float(r["orders"]) > 0 else 0.0,
        axis=1,
    )

    recorded_po = po_summary[po_summary["_po_session"].astype(str).str.lower() != "tidak tercatat"]
    n_po_sessions = int(len(recorded_po)) if not recorded_po.empty else 0
    avg_orders_po = float(recorded_po["orders"].mean()) if n_po_sessions > 0 else 0.0

    completed_pct = None
    if status_col:
        order_status_df = po_work[["order_id", status_col]].drop_duplicates(subset=["order_id"])
        st_low = order_status_df[status_col].fillna("").astype(str).str.strip().str.lower()
        done_mask = st_low.str.contains(r"selesai|completed|delivered|terkirim|diterima", regex=True)
        completed_pct = (float(done_mask.sum()) / max(len(order_status_df), 1)) * 100.0

    pk1, pk2, pk3 = st.columns(3)
    with pk1:
        mark_layout_row("kt-kpi-3-row")
        render_kpi_card(
            "Sesi Open PO Tercatat",
            fmt_int(n_po_sessions),
            delta=f"Sumber: {po_source_col}" if po_source_col else "Kolom PO tidak ditemukan",
            icon_name="database",
            dark_mode=dark_mode,
            delta_positive=n_po_sessions > 0,
        )
    with pk2:
        render_kpi_card(
            "Rata-rata Order per Sesi PO",
            f"{avg_orders_po:.1f}" if n_po_sessions > 0 else "-",
            delta=f"Total {fmt_int(total_orders)} order aktif",
            icon_name="shopping_bag",
            dark_mode=dark_mode,
            delta_positive=True,
        )
    with pk3:
        if completed_pct is not None:
            render_kpi_card(
                "Rasio Pesanan Selesai",
                f"{completed_pct:.1f}%",
                delta=f"Berdasarkan {status_col}",
                icon_name="users",
                dark_mode=dark_mode,
                delta_positive=completed_pct >= 80.0,
            )
        else:
            avg_units = float(po_work["quantity"].sum()) / max(total_orders, 1)
            render_kpi_card(
                "Rata-rata Unit per Order",
                f"{avg_units:.2f}",
                delta="Kolom status pesanan belum tersedia",
                icon_name="bar_chart",
                dark_mode=dark_mode,
                delta_positive=True,
            )

    st.markdown("<div style='height:12px'></div>", unsafe_allow_html=True)

    cpo1, cpo2 = st.columns([1.25, 1])
    with cpo1:
        mark_layout_row("kt-chart-pair")
        po_cd = [[int(o), float(q)] for o, q in zip(po_summary["orders"], po_summary["qty"])]
        fig_po = go.Figure(
            go.Bar(
                x=po_summary["_po_session"].astype(str),
                y=po_summary["revenue"],
                customdata=po_cd,
                marker_color=pal["primary"],
                name="Pendapatan Bersih",
                hovertemplate="<b>%{x}</b><br>Omzet: Rp %{y:,.0f}<br>Order: %{customdata[0]:,}<br>Unit: %{customdata[1]:,.0f}<extra></extra>",
            )
        )
        fig_po.update_layout(
            title="Pendapatan per Sesi Open PO",
            xaxis_title="Sesi PO",
            yaxis_title="Pendapatan Bersih (Rp)",
            xaxis_type="category",
        )
        fig_po = apply_kriyatrack_plotly_theme(fig_po, hovermode="x unified", dark_mode=dark_mode, height=370)
        fig_po.update_xaxes(categoryorder="array", categoryarray=po_summary["_po_session"].astype(str).tolist())
        render_plotly(fig_po, key=f"kt_po_rev_{theme_tag}")

    with cpo2:
        if status_col:
            st_df = (
                po_work[["order_id", status_col]]
                .drop_duplicates(subset=["order_id"])
                .assign(_st=lambda d: d[status_col].fillna("Tidak Tercatat").astype(str).str.strip().replace("", "Tidak Tercatat"))
                .groupby("_st", as_index=False)["order_id"]
                .nunique()
                .rename(columns={"order_id": "orders"})
                .sort_values("orders", ascending=True)
            )
            fig_st = go.Figure(
                go.Bar(
                    y=st_df["_st"],
                    x=st_df["orders"],
                    orientation="h",
                    marker_color=pal["secondary"],
                    name="Order",
                    hovertemplate="Order: %{x:,}<extra></extra>",
                )
            )
            fig_st.update_layout(title="Distribusi Status Pesanan", xaxis_title="Jumlah Order")
            fig_st = apply_kriyatrack_plotly_theme(fig_st, hovermode="y unified", dark_mode=dark_mode, height=370)
            render_plotly(fig_st, key=f"kt_po_status_{theme_tag}")
        else:
            fig_po_ord = go.Figure(
                go.Bar(
                    x=po_summary["_po_session"].astype(str),
                    y=po_summary["orders"],
                    marker_color=pal["secondary"],
                    name="Jumlah Order",
                    hovertemplate="<b>%{x}</b><br>Order: %{y:,}<extra></extra>",
                )
            )
            fig_po_ord.update_layout(
                title="Jumlah Pesanan per Sesi Open PO",
                xaxis_title="Sesi PO",
                yaxis_title="Jumlah Order",
                xaxis_type="category",
            )
            fig_po_ord = apply_kriyatrack_plotly_theme(fig_po_ord, hovermode="x unified", dark_mode=dark_mode, height=370)
            fig_po_ord.update_xaxes(categoryorder="array", categoryarray=po_summary["_po_session"].astype(str).tolist())
            render_plotly(fig_po_ord, key=f"kt_po_orders_{theme_tag}")

    loc_col = city_col or prov_col
    if courier_col or loc_col:
        sc1, sc2 = st.columns(2)
        with sc1:
            mark_layout_row("kt-chart-pair")
            if courier_col:
                cour_df = (
                    po_work[["order_id", courier_col]]
                    .drop_duplicates(subset=["order_id"])
                    .assign(_c=lambda d: d[courier_col].fillna("Tidak Tercatat").astype(str).str.strip().replace("", "Tidak Tercatat"))
                    .groupby("_c", as_index=False)["order_id"]
                    .nunique()
                    .rename(columns={"order_id": "orders"})
                    .sort_values("orders", ascending=False)
                    .head(10)
                    .iloc[::-1]
                )
                fig_cour = go.Figure(
                    go.Bar(
                        y=cour_df["_c"],
                        x=cour_df["orders"],
                        orientation="h",
                        marker_color=pal["accent"],
                        name="Order",
                        hovertemplate="Order: %{x:,}<extra></extra>",
                    )
                )
                fig_cour.update_layout(title="Top 10 Opsi Pengiriman / Kurir", xaxis_title="Jumlah Order")
                fig_cour = apply_kriyatrack_plotly_theme(fig_cour, hovermode="y unified", dark_mode=dark_mode, height=340)
                render_plotly(fig_cour, key=f"kt_courier_{theme_tag}")
            else:
                st.info("Kolom kurir / opsi pengiriman belum tersedia di dataset ini.")

        with sc2:
            if loc_col:
                loc_label = "Kota/Kabupaten" if loc_col == city_col else "Provinsi"
                loc_df = (
                    po_work[["order_id", loc_col]]
                    .drop_duplicates(subset=["order_id"])
                    .assign(_l=lambda d: d[loc_col].fillna("Tidak Tercatat").astype(str).str.strip().replace("", "Tidak Tercatat"))
                    .groupby("_l", as_index=False)["order_id"]
                    .nunique()
                    .rename(columns={"order_id": "orders"})
                    .sort_values("orders", ascending=False)
                    .head(10)
                    .iloc[::-1]
                )
                fig_loc = go.Figure(
                    go.Bar(
                        y=loc_df["_l"],
                        x=loc_df["orders"],
                        orientation="h",
                        marker_color=pal["primary"],
                        name="Order",
                        hovertemplate="Order: %{x:,}<extra></extra>",
                    )
                )
                fig_loc.update_layout(title=f"Top 10 Wilayah Tujuan ({loc_label})", xaxis_title="Jumlah Order")
                fig_loc = apply_kriyatrack_plotly_theme(fig_loc, hovermode="y unified", dark_mode=dark_mode, height=340)
                render_plotly(fig_loc, key=f"kt_loc_{theme_tag}")
            else:
                st.info("Kolom kota/provinsi pengiriman belum tersedia di dataset ini.")

    po_table = po_summary.assign(
        revenue=po_summary["revenue"].round(0),
        aov=po_summary["aov"].round(0),
        qty=po_summary["qty"].round(0),
    ).rename(
        columns={
            "_po_session": "Sesi PO",
            "orders": "Total Order",
            "buyers": "Pembeli Unik",
            "qty": "Unit Terjual",
            "revenue": "Pendapatan Bersih (Rp)",
            "aov": "AOV (Rp)",
        }
    )
    st.dataframe(po_table, use_container_width=True, hide_index=True)
    st.download_button(
        "Unduh Ringkasan Sesi PO (CSV)",
        data=po_table.to_csv(index=False).encode("utf-8"),
        file_name="kriyatrack_ringkasan_po.csv",
        mime="text/csv",
    )

st.markdown("<div style='height:12px'></div>", unsafe_allow_html=True)
st.caption(f"Sumber data: {data_source_label} · KriyaTrack — Tim A26-CS288, Asah 2026")