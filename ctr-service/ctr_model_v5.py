"""
BrandScope AI - CTR Strategy Module v5 (CatBoost, GPU-trained)
===============================================================
Input : customer_segment, campaign_goal, daily_budget_inr
Output: ranked platforms with recommended time, campaign days,
        estimated clicks, estimated CPC and a final recommendation score
        (same dict schema as the original CTRRecommender.recommend()).

Commands
    python ctr_module_v5.py train   # run on the GPU server (trains + builds bundle)
    python ctr_module_v5.py demo    # run anywhere the bundle exists (CPU is fine)

Usage from the website/API
    from ctr_module_v5 import CTRRecommender
    rec = CTRRecommender()
    result = rec.recommend("travel", "market_expansion", 20000)

How the pieces fit (same design as the original module)
  - CatBoost model (Avazu)      -> best time-of-day for each platform context
  - Social-media calibration    -> platform baseline CTR, segment/goal lifts,
                                   campaign-duration decay curves
  - Budget maths                -> estimated clicks and CPC
"""
import os
import sys
import gc
import json
import pickle
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier, Pool
from sklearn.metrics import roc_auc_score, log_loss, average_precision_score


# =======================================
# CONFIGURATION
# =======================================
# Paths are relative to this file, so the same layout works on the GPU server
# and on teammates' machines. Override with environment variables if needed.
HERE = os.path.dirname(os.path.abspath(__file__))

AVAZU_PATH = os.environ.get(
    "BRANDSCOPE_AVAZU", os.path.join(HERE, "avazu-ctr-prediction", "train.csv"))
SOCIAL_PATH = os.environ.get(
    "BRANDSCOPE_SOCIAL",
    os.path.join(HERE, "SocialMediaAdvertizingDataset", "Social_Media_Advertising.csv"))
MODEL_DIR = os.environ.get("BRANDSCOPE_MODEL_DIR", os.path.join(HERE, "models"))

MODEL_FILENAME = "ctr_v5_serving.cbm"
BUNDLE_FILENAME = "brandscope_ctr_bundle_v5.pkl"

_n = os.environ.get("BRANDSCOPE_NROWS", "10000000").lower()
AVAZU_NROWS = None if _n == "all" else int(_n)
TASK_TYPE = os.environ.get("BRANDSCOPE_TASK_TYPE", "GPU")   # "CPU" to test locally

# Serving model: only features that can be set from a campaign request.
# (No device / user / count features -- those don't exist at request time.)
# Request-time features. day_of_week is deliberately excluded: with only a few
# days of training data it acts as a date ID and hurts a chronological split.
# Ad/inventory columns (C14-C21, site/app ids) are filled at request time with
# the most common real values for in-app vs web traffic (see profiles).
PROFILE_COLS = [
    "C1", "banner_pos", "site_id", "site_domain", "site_category",
    "app_id", "app_domain", "app_category", "device_type", "device_conn_type",
    "C14", "C15", "C16", "C17", "C18", "C19", "C20", "C21",
]
SERVING_CAT = PROFILE_COLS + ["is_app", "hour_of_day", "time_slot"]
NO_APP_ID = "ecad2386"   # Avazu's placeholder app_id for web (non-app) traffic

CATBOOST_PARAMS = dict(
    iterations=2000,
    learning_rate=0.05,
    depth=8,
    l2_leaf_reg=6.0,
    loss_function="Logloss",
    eval_metric="AUC",
    random_seed=42,
    early_stopping_rounds=100,
    max_ctr_complexity=3,
    task_type=TASK_TYPE,
    verbose=200,
)
if TASK_TYPE == "GPU":
    CATBOOST_PARAMS["devices"] = "0"


# ============================================================
# BUSINESS RULES (unchanged from the original module)
# ============================================================
DEFAULT_CPM_INR = 15.0
DECAY_THRESHOLD = 0.60

# CTR caps prevent unrealistic outputs if the social dataset has inflated CTR.
MAX_PLATFORM_BASELINE_CTR = 0.08
MAX_FINAL_CTR = 0.12

LIFT_SMOOTHING = 50
MIN_LIFT = 0.50
MAX_LIFT = 2.00


# =====================================
# SUPPORTED VALUES
# =====================================

DATASET_SUPPORTED_SEGMENTS = [
    "health",
    "home",
    "technology",
    "food",
    "fashion"
]

EXTENDED_SEGMENTS = [
    "education",
    "entertainment",
    "finance",
    "travel",
    "ecommerce",
    "b2b",
    "real_estate"
]

SUPPORTED_SEGMENTS = DATASET_SUPPORTED_SEGMENTS + EXTENDED_SEGMENTS

DATASET_SUPPORTED_PLATFORMS = [
    "instagram",
    "facebook",
    "pinterest",
    "twitter"
]

EXTENDED_PLATFORMS = [
    "linkedin",
    "google_display"
]

SUPPORTED_PLATFORMS = DATASET_SUPPORTED_PLATFORMS + EXTENDED_PLATFORMS


# =====================================
# PLATFORM CONFIGURATION
# =====================================

PLATFORM_CONFIGS = {
    "instagram": {
        "display_name": "Instagram",
        "platform_type": 1,
        "site_category": 3,
        "app_category": 5,
        "banner_pos": 0
    },
    "facebook": {
        "display_name": "Facebook",
        "platform_type": 1,
        "site_category": 4,
        "app_category": 5,
        "banner_pos": 0
    },
    "pinterest": {
        "display_name": "Pinterest",
        "platform_type": 1,
        "site_category": 3,
        "app_category": 5,
        "banner_pos": 0
    },
    "twitter": {
        "display_name": "Twitter",
        "platform_type": 1,
        "site_category": 4,
        "app_category": 5,
        "banner_pos": 0
    },
    "linkedin": {
        "display_name": "LinkedIn",
        "platform_type": 1,
        "site_category": 6,
        "app_category": 3,
        "banner_pos": 0
    },
    "google_display": {
        "display_name": "Google Display",
        "platform_type": 0,
        "site_category": 2,
        "app_category": 0,
        "banner_pos": 1
    }
}

PLATFORM_FALLBACK_CTR = {
    "instagram": 0.0068,
    "facebook": 0.0090,
    "pinterest": 0.0065,
    "twitter": 0.0055,
    "linkedin": 0.0045,
    "google_display": 0.0046
}

TIME_SLOTS = {
    "morning": {
        "display_name": "Morning",
        "time_slot": 0,
        "hour_of_day": 9
    },
    "afternoon": {
        "display_name": "Afternoon",
        "time_slot": 1,
        "hour_of_day": 14
    },
    "evening": {
        "display_name": "Evening",
        "time_slot": 2,
        "hour_of_day": 18
    },
    "night": {
        "display_name": "Night",
        "time_slot": 3,
        "hour_of_day": 22
    }
}


# =====================================
# EXTENDED FALLBACK RULES
# =====================================

CATEGORY_PLATFORM_PRIORS = {                        # weights
    "fashion": {
        "instagram": 1.60,
        "pinterest": 1.45,
        "facebook": 1.25,
        "twitter": 0.80,
        "google_display": 0.90,
        "linkedin": 0.45
    },
    "food": {
        "instagram": 1.45,
        "facebook": 1.30,
        "pinterest": 1.15,
        "twitter": 0.85,
        "google_display": 0.90,
        "linkedin": 0.40
    },
    "technology": {
        "twitter": 1.35,
        "linkedin": 1.50,
        "google_display": 1.35,
        "facebook": 1.10,
        "instagram": 0.95,
        "pinterest": 0.75
    },
    "health": {
        "facebook": 1.35,
        "google_display": 1.25,
        "instagram": 1.10,
        "pinterest": 1.00,
        "twitter": 0.85,
        "linkedin": 0.95
    },
    "home": {
        "pinterest": 1.55,
        "instagram": 1.25,
        "facebook": 1.10,
        "google_display": 1.00,
        "twitter": 0.70,
        "linkedin": 0.50
    },
    "education": {
        "linkedin": 1.80,
        "google_display": 1.45,
        "facebook": 1.10,
        "twitter": 1.00,
        "instagram": 0.85,
        "pinterest": 0.75
    },
    "entertainment": {
        "instagram": 1.45,
        "twitter": 1.35,
        "facebook": 1.25,
        "pinterest": 1.00,
        "google_display": 0.90,
        "linkedin": 0.40
    },
    "finance": {
        "linkedin": 1.55,
        "google_display": 1.45,
        "facebook": 1.05,
        "twitter": 0.95,
        "instagram": 0.75,
        "pinterest": 0.60
    },
    "travel": {
        "instagram": 1.45,
        "pinterest": 1.30,
        "facebook": 1.15,
        "google_display": 1.05,
        "twitter": 0.90,
        "linkedin": 0.45
    },
    "ecommerce": {
        "instagram": 1.35,
        "facebook": 1.30,
        "pinterest": 1.25,
        "google_display": 1.15,
        "twitter": 0.85,
        "linkedin": 0.50
    },
    "b2b": {
        "linkedin": 2.00,
        "google_display": 1.40,
        "twitter": 1.10,
        "facebook": 0.90,
        "instagram": 0.65,
        "pinterest": 0.50
    },
    "real_estate": {
        "facebook": 1.30,
        "google_display": 1.25,
        "instagram": 1.10,
        "pinterest": 1.05,
        "linkedin": 0.85,
        "twitter": 0.70
    }
}

CAMPAIGN_GOAL_PRIORS = {
    "brand_awareness": {
        "instagram": 1.25,
        "facebook": 1.20,
        "twitter": 1.10,
        "pinterest": 1.05,
        "google_display": 1.00,
        "linkedin": 0.85
    },
    "increase_sales": {
        "facebook": 1.30,
        "instagram": 1.20,
        "pinterest": 1.15,
        "google_display": 1.10,
        "twitter": 0.90,
        "linkedin": 0.80
    },
    "product_launch": {
        "instagram": 1.25,
        "twitter": 1.20,
        "facebook": 1.10,
        "pinterest": 1.00,
        "google_display": 1.00,
        "linkedin": 1.00
    },
    "market_expansion": {
        "facebook": 1.25,
        "instagram": 1.15,
        "twitter": 1.10,
        "google_display": 1.05,
        "pinterest": 1.00,
        "linkedin": 0.90
    }
}




# ================================
# UTILITY FUNCTIONS
# ================================

def normalize_key(value):
    value = str(value).strip().lower()
    value = value.replace("&", "and")
    value = value.replace("-", " ")
    value = value.replace("/", " ")
    value = value.replace(".", " ")
    value = "_".join(value.split())
    return value


def clean_columns(df):
    df.columns = (
        df.columns
        .str.strip()
        .str.lower()
        .str.replace(r"[^a-z0-9]", "_", regex=True)
        .str.replace(r"_+", "_", regex=True)
        .str.strip("_")
    )
    return df


def find_col(df, keywords):
    for col in df.columns:
        if any(k in col for k in keywords):
            return col
    return None


def parse_duration_days(value):
    extracted = pd.Series(str(value)).str.extract(r"(\d+)", expand=False).iloc[0]
    days = pd.to_numeric(extracted, errors="coerce")
    if pd.isna(days) or days <= 0:
        return None
    return int(days)


def normalize_customer_segment(value):
    key = normalize_key(value)

    aliases = {
        "tech": "technology",
        "technology": "technology",
        "fashion": "fashion",
        "food": "food",
        "health": "health",
        "home": "home",
        "education": "education",
        "edtech": "education",
        "course": "education",
        "courses": "education",
        "school": "education",
        "college": "education",
        "university": "education",
        "entertainment": "entertainment",
        "event": "entertainment",
        "music": "entertainment",
        "gaming": "entertainment",
        "finance": "finance",
        "fintech": "finance",
        "travel": "travel",
        "tourism": "travel",
        "ecommerce": "ecommerce",
        "e_commerce": "ecommerce",
        "retail": "ecommerce",
        "b2b": "b2b",
        "business": "b2b",
        "enterprise": "b2b",
        "real_estate": "real_estate",
        "property": "real_estate"
    }

    return aliases.get(key, key if key in SUPPORTED_SEGMENTS else "general")


def normalize_campaign_goal(value):
    key = normalize_key(value)

    aliases = {
        "product_launch": "product_launch",
        "market_expansion": "market_expansion",
        "increase_sales": "increase_sales",
        "brand_awareness": "brand_awareness"
    }

    return aliases.get(key, key)


def normalize_platform(value):
    key = normalize_key(value)

    aliases = {
        "instagram": "instagram",
        "facebook": "facebook",
        "pinterest": "pinterest",
        "twitter": "twitter",
        "x": "twitter",
        "linkedin": "linkedin",
        "linked_in": "linkedin",
        "google": "google_display",
        "google_display": "google_display",
        "display": "google_display"
    }

    return aliases.get(key, key)




# ============================================================
# SOCIAL MEDIA DATASET + STRATEGY CALIBRATION (unchanged)
# ============================================================

def load_social_media(path=SOCIAL_PATH):
    print("[Social] Loading...")

    if not os.path.exists(path):
        raise FileNotFoundError(f"Social media file not found: {path}")

    df = pd.read_csv(path)
    df = clean_columns(df)

    df.attrs["platform_col"] = find_col(df, ["platform", "channel", "network"])
    df.attrs["ctr_col"] = find_col(df, ["ctr", "click_through", "click_rate"])
    df.attrs["duration_col"] = find_col(df, ["duration", "days", "period"])

    clicks_col = find_col(df, ["clicks", "click"])
    impressions_col = find_col(df, ["impressions", "impression", "views"])

    ctr_col = df.attrs["ctr_col"]

    if ctr_col:
        df[ctr_col] = pd.to_numeric(
            df[ctr_col].astype(str).str.replace("%", "", regex=False).str.strip(),
            errors="coerce"
        )

    elif clicks_col and impressions_col:
        print("[Social] CTR column not found. Computing CTR from clicks / impressions.")

        clicks = pd.to_numeric(df[clicks_col], errors="coerce")
        impressions = pd.to_numeric(df[impressions_col], errors="coerce")

        df["computed_ctr"] = clicks / impressions.replace(0, np.nan)
        df["computed_ctr"] = df["computed_ctr"].replace([np.inf, -np.inf], np.nan)

        df.attrs["ctr_col"] = "computed_ctr"

    required_cols = [
        "customer_segment",
        "campaign_goal",
        "channel_used"
    ]

    missing = [c for c in required_cols if c not in df.columns]
    if missing:
        raise ValueError(f"Social Media dataset missing required columns: {missing}")

    print(f"[Social] Shape: {df.shape}")
    print(
        f"[Social] Detected → platform='{df.attrs['platform_col']}' | "
        f"ctr='{df.attrs['ctr_col']}' | duration='{df.attrs['duration_col']}'"
    )

    return df



# ============================================================
# SOCIAL MEDIA CALIBRATION
# ============================================================

def prepare_social_for_calibration(df):
    df = df.copy()

    platform_col = df.attrs.get("platform_col")
    ctr_col = df.attrs.get("ctr_col")

    if not platform_col or not ctr_col:
        raise ValueError("Platform or CTR column could not be detected in Social Media dataset.")

    df = df.dropna(subset=[
        platform_col,
        ctr_col,
        "customer_segment",
        "campaign_goal"
    ]).copy()

    df["platform_key"] = df[platform_col].apply(normalize_platform)
    df["segment_key"] = df["customer_segment"].apply(normalize_customer_segment)
    df["goal_key"] = df["campaign_goal"].apply(normalize_campaign_goal)

    df["ctr_value"] = pd.to_numeric(df[ctr_col], errors="coerce")
    df = df.dropna(subset=["ctr_value"])
    df = df[df["ctr_value"] > 0]

    if df["ctr_value"].mean() > 1:
        df["ctr_value"] = df["ctr_value"] / 100

    df["ctr_value"] = df["ctr_value"].clip(
        lower=0.0001,
        upper=MAX_PLATFORM_BASELINE_CTR
    )

    return df


def build_platform_baselines(df):
    baselines = (
        df.groupby("platform_key")["ctr_value"]
        .mean()
        .clip(lower=0.0001, upper=MAX_PLATFORM_BASELINE_CTR)
        .to_dict()
    )

    for platform in SUPPORTED_PLATFORMS:
        if platform not in baselines:
            baselines[platform] = PLATFORM_FALLBACK_CTR.get(platform, 0.006)

    return baselines


def build_lift_table(df, group_col):
    table = {}

    platform_means = (
        df.groupby("platform_key")["ctr_value"]
        .mean()
        .to_dict()
    )

    grouped = (
        df.groupby([group_col, "platform_key"])["ctr_value"]
        .agg(["mean", "count"])
        .reset_index()
    )

    for _, row in grouped.iterrows():
        group_value = row[group_col]
        platform = row["platform_key"]

        group_mean = float(row["mean"])
        count = int(row["count"])

        platform_mean = platform_means.get(platform, df["ctr_value"].mean())
        if platform_mean <= 0:
            platform_mean = df["ctr_value"].mean()

        smoothed_mean = (
            (group_mean * count) + (platform_mean * LIFT_SMOOTHING)
        ) / (count + LIFT_SMOOTHING)

        lift = smoothed_mean / platform_mean
        lift = float(np.clip(lift, MIN_LIFT, MAX_LIFT))

        if group_value not in table:
            table[group_value] = {}

        table[group_value][platform] = lift

    return table


def build_strategy_calibration(df):
    print("[Calibration] Building dynamic strategy calibration from Social Media dataset...")

    prepared = prepare_social_for_calibration(df)

    platform_baselines = build_platform_baselines(prepared)

    segment_lift = build_lift_table(prepared, "segment_key")
    goal_lift = build_lift_table(prepared, "goal_key")
    calibration = {
        "platform_baselines": platform_baselines,
        "segment_lift": segment_lift,
        "goal_lift": goal_lift,
        "observed_segments": sorted(prepared["segment_key"].dropna().unique().tolist()),
        "observed_goals": sorted(prepared["goal_key"].dropna().unique().tolist()),
        "observed_platforms": sorted(prepared["platform_key"].dropna().unique().tolist()),
        "global_ctr": float(prepared["ctr_value"].mean())
    }

    print("[Calibration] Observed customer segments:")
    print(calibration["observed_segments"])

    print("[Calibration] Observed campaign goals:")
    print(calibration["observed_goals"])

    print("[Calibration] Observed platforms:")
    print(calibration["observed_platforms"])

    print("[Calibration] Platform baselines:")
    for platform, ctr in platform_baselines.items():
        print(f"  {platform}: {ctr:.4f}")

    return calibration


def build_decay_curves(df, strategy_calibration):
    prepared = prepare_social_for_calibration(df)
    duration_col = df.attrs.get("duration_col")

    if not duration_col or duration_col not in df.columns:
        print("[Calibrator] No duration column found. Synthesising decay curves.")
        return synthesize_decay_curves(strategy_calibration["platform_baselines"])

    prepared["campaign_day"] = df.loc[prepared.index, duration_col].apply(parse_duration_days)
    prepared = prepared.dropna(subset=["campaign_day"])

    if prepared.empty:
        print("[Calibrator] Duration data empty after cleaning. Synthesising decay curves.")
        return synthesize_decay_curves(strategy_calibration["platform_baselines"])

    decay = (
        prepared
        .groupby(["platform_key", "campaign_day"])["ctr_value"]
        .mean()
        .reset_index()
        .rename(columns={
            "platform_key": "platform",
            "ctr_value": "avg_ctr"
        })
    )

    decay["avg_ctr"] = decay["avg_ctr"].clip(
        lower=0.0001,
        upper=MAX_PLATFORM_BASELINE_CTR
    )

    return decay


def synthesize_decay_curves(platform_baselines):
    rows = []

    for platform, peak in platform_baselines.items():
        for day in range(1, 31):
            factor = max(1 - 0.035 * max(0, day - 5), 0.30)

            rows.append({
                "platform": platform,
                "campaign_day": day,
                "avg_ctr": peak * factor
            })

    return pd.DataFrame(rows)




# ============================================================
# AVAZU SERVING-MODEL TRAINING (GPU)
# ============================================================

def load_avazu_serving(path=AVAZU_PATH, nrows=AVAZU_NROWS):
    print(f"[Avazu] Reading {'all' if nrows is None else f'{nrows:,}'} rows...")
    if not os.path.exists(path):
        raise FileNotFoundError(f"Avazu file not found: {path}")

    raw_cols = list(PROFILE_COLS)
    keep = ["click", "hour"] + raw_cols
    dtype_map = {c: str for c in raw_cols}
    dtype_map["click"] = "int8"

    df = pd.read_csv(path, nrows=nrows, usecols=lambda c: c in keep, dtype=dtype_map)
    print(f"[Avazu] Shape: {df.shape} | CTR: {df['click'].mean():.4f}")
    print(f"[Avazu] hour range: {df['hour'].min()} -> {df['hour'].max()}")
    return df


def engineer_serving_features(df):
    df = df.copy()
    h = df["hour"].astype(str).str.zfill(8)
    hod = h.str[-2:].astype(int)
    slot = np.select([hod.between(6, 11), hod.between(12, 16), hod.between(17, 20)],
                     [0, 1, 2], default=3)

    df["hour_of_day"] = hod.astype(str)
    df["time_slot"] = pd.Series(slot, index=df.index).astype(str)
    df["is_app"] = (df["app_id"] != NO_APP_ID).astype(int).astype(str)
    return df


def chronological_split(df, train_frac=0.70, val_frac=0.15):
    df = df.sort_values("hour", kind="mergesort").reset_index(drop=True)
    n = len(df)
    a, b = int(n * train_frac), int(n * (train_frac + val_frac))
    train_df, val_df, test_df = df.iloc[:a].copy(), df.iloc[a:b].copy(), df.iloc[b:].copy()
    print("\n[Split] CHRONOLOGICAL 70/15/15")
    for name, part in (("Train", train_df), ("Val", val_df), ("Test", test_df)):
        print(f"  {name:5s}: {part.shape} CTR={part['click'].mean():.4f}")
    return train_df, val_df, test_df


def build_context_profiles(train_df):
    """Most common real Avazu values for in-app vs web traffic. Used to turn
    'Instagram' / 'Google Display' into a realistic feature row at request time."""
    profiles = {}
    for name, flag in (("app", "1"), ("web", "0")):
        part = train_df[train_df["is_app"] == flag]
        if part.empty:
            part = train_df
        profiles[name] = {c: part[c].value_counts().idxmax() for c in PROFILE_COLS}
    print("\n[Profiles] app:", profiles["app"])
    print("[Profiles] web:", profiles["web"])
    return profiles


def _metrics(y_true, y_prob):
    return {
        "auc_roc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "log_loss": round(float(log_loss(y_true, y_prob)), 4),
        "average_precision": round(float(average_precision_score(y_true, y_prob)), 4),
    }


def train_pipeline():
    print("=" * 60)
    print("BRANDSCOPE AI - CTR STRATEGY MODULE v5 (CatBoost)")
    print("=" * 60)

    # Fail fast: the social dataset is needed for the final bundle.
    if not os.path.exists(SOCIAL_PATH):
        raise FileNotFoundError(
            f"Social media dataset not found: {SOCIAL_PATH}\n"
            "Upload the SocialMediaAdvertizingDataset folder next to this script.")
    os.makedirs(MODEL_DIR, exist_ok=True)

    df = engineer_serving_features(load_avazu_serving())
    train_df, val_df, test_df = chronological_split(df)
    del df
    gc.collect()

    profiles = build_context_profiles(train_df)

    def make_pool(part, with_label=True):
        return Pool(part[SERVING_CAT],
                    part["click"].astype(int) if with_label else None,
                    cat_features=SERVING_CAT)

    train_pool, val_pool, test_pool = make_pool(train_df), make_pool(val_df), make_pool(test_df)
    y_val, y_test = val_df["click"].astype(int), test_df["click"].astype(int)

    print(f"\n[Train] Fitting CatBoost ({TASK_TYPE})...")
    model = CatBoostClassifier(**CATBOOST_PARAMS)
    model.fit(train_pool, eval_set=val_pool, use_best_model=True)
    best_iter = int(model.get_best_iteration())

    print("\n[Feature Importance]")
    print(model.get_feature_importance(train_pool, prettified=True).to_string(index=False))

    val_m = _metrics(y_val, model.predict_proba(val_pool)[:, 1])
    test_m = _metrics(y_test, model.predict_proba(test_pool)[:, 1])
    print(f"\n  VAL  AUC={val_m['auc_roc']}  LogLoss={val_m['log_loss']}  AP={val_m['average_precision']}")
    print(f"  TEST AUC={test_m['auc_roc']}  LogLoss={test_m['log_loss']}  AP={test_m['average_precision']}")

    model.save_model(os.path.join(MODEL_DIR, MODEL_FILENAME))

    print("\n[Calibration] Building strategy calibration from Social Media dataset...")
    social_raw = load_social_media()
    strategy_calibration = build_strategy_calibration(social_raw)
    decay = build_decay_curves(social_raw, strategy_calibration)

    bundle = {
        "model_file": MODEL_FILENAME,
        "serving_cat": SERVING_CAT,
        "profiles": profiles,
        "strategy_calibration": strategy_calibration,
        "decay": decay,
        "metrics": {"best_iteration": best_iter, "val": val_m, "test": test_m},
        "metadata": {
            "module": "BrandScope CTR Strategy Module",
            "model_type": "CatBoost (serving model, context features only)",
            "bundle_version": "5.0",
            "avazu_rows": AVAZU_NROWS,
            "split": "chronological 70/15/15",
            "inputs": ["customer_segment", "campaign_goal", "daily_budget_inr"],
            "supported_platforms": SUPPORTED_PLATFORMS,
            "supported_segments": SUPPORTED_SEGMENTS,
        },
    }
    with open(os.path.join(MODEL_DIR, BUNDLE_FILENAME), "wb") as f:
        pickle.dump(bundle, f)
    with open(os.path.join(MODEL_DIR, "results_v5_serving.json"), "w") as f:
        json.dump(bundle["metrics"], f, indent=2)

    print(f"\n[Saved] {os.path.join(MODEL_DIR, MODEL_FILENAME)}")
    print(f"[Saved] {os.path.join(MODEL_DIR, BUNDLE_FILENAME)}")
    print("\nNext: python ctr_module_v5.py demo")


# ============================================================
# CTR RECOMMENDER (what the website / API calls)
# ============================================================

class CTRRecommender:
    def __init__(self, model_dir=None):
        model_dir = model_dir or MODEL_DIR
        bundle_path = os.path.join(model_dir, BUNDLE_FILENAME)
        if not os.path.exists(bundle_path):
            raise FileNotFoundError(
                f"Model bundle not found: {bundle_path}\n"
                "Run `python ctr_module_v5.py train` first, or copy the 'models' "
                "folder from the GPU server next to this file.")

        with open(bundle_path, "rb") as f:
            bundle = pickle.load(f)

        model_path = os.path.join(model_dir, bundle["model_file"])
        if not os.path.exists(model_path):
            raise FileNotFoundError(
                f"CatBoost model artifact not found: {model_path}. "
                "The v5 bundle references this file and serving cannot start without it."
            )

        self.model = CatBoostClassifier()
        self.model.load_model(model_path)
        self.serving_cat = bundle["serving_cat"]
        self.profiles = bundle["profiles"]
        self.strategy_calibration = bundle["strategy_calibration"]
        self.decay = bundle["decay"]
        self.metrics = bundle.get("metrics", {})
        print("[CTRRecommender] v5 bundle loaded successfully.")

    # ---- recommend() and scoring helpers: unchanged from the original ----

    def recommend(
        self,
        customer_segment: str,
        campaign_goal: str,
        daily_budget_inr: float
    ) -> dict:

        segment_key = normalize_customer_segment(customer_segment)
        goal_key = normalize_campaign_goal(campaign_goal)

        rows = []

        for platform_name, p_cfg in PLATFORM_CONFIGS.items():
            platform_baseline_ctr = self._get_platform_baseline_ctr(platform_name)

            best_slot_key, base_ctr = self._score_time_slots(
                p_cfg=p_cfg,
                platform_ctr=platform_baseline_ctr
            )

            segment_lift = self._get_segment_lift(segment_key, platform_name)
            goal_lift = self._get_goal_lift(goal_key, platform_name)

            final_ctr = self._combine_scores(
                base_ctr=base_ctr,
                segment_lift=segment_lift,
                goal_lift=goal_lift
            )

            campaign_days = self._optimal_duration(platform_name)

            estimated_clicks, estimated_cpc = self._budget_estimates(
                ctr=final_ctr,
                daily_budget=daily_budget_inr,
                duration_days=campaign_days
            )

            platform_fit_score = self._platform_fit_score(
                segment_lift=segment_lift,
                goal_lift=goal_lift
            )

            final_score = self._final_recommendation_score(
                expected_ctr=final_ctr,
                platform_fit_score=platform_fit_score,
                estimated_cpc=estimated_cpc
            )

            rows.append({
                "rank": 0,
                "platform": p_cfg["display_name"],
                "recommended_time": TIME_SLOTS[best_slot_key]["display_name"],
                "expected_ctr_percent": round(final_ctr * 100, 2),
                "recommended_campaign_days": campaign_days,
                "estimated_clicks": estimated_clicks,
                "estimated_cpc_inr": round(estimated_cpc, 2),
                "platform_fit_score": round(platform_fit_score, 2),
                "final_recommendation_score": round(final_score, 2)
            })

        ranked = (
            pd.DataFrame(rows)
            .sort_values("final_recommendation_score", ascending=False)
            .reset_index(drop=True)
        )

        ranked["rank"] = ranked.index + 1

        recommendations = ranked.to_dict(orient="records")

        return {
            "input": {
                "customer_segment": segment_key,
                "campaign_goal": goal_key,
                "daily_budget_inr": daily_budget_inr
            },
            "platforms": recommendations,
            "best_overall": recommendations[0],
            "supported_customer_segments": SUPPORTED_SEGMENTS,
            "supported_campaign_goals": [
                "product_launch",
                "market_expansion",
                "increase_sales",
                "brand_awareness"
            ],
            "supported_platforms": SUPPORTED_PLATFORMS
        }

    def _get_platform_baseline_ctr(self, platform_name):
        baselines = self.strategy_calibration["platform_baselines"]

        ctr = baselines.get(
            platform_name,
            PLATFORM_FALLBACK_CTR.get(platform_name, 0.006)
        )

        return float(np.clip(ctr, 0.0001, MAX_PLATFORM_BASELINE_CTR))

    def _get_segment_lift(self, segment_key, platform_name):
        table = self.strategy_calibration.get("segment_lift", {})

        if segment_key in table and platform_name in table[segment_key]:
            return table[segment_key][platform_name]

        return CATEGORY_PLATFORM_PRIORS.get(segment_key, {}).get(platform_name, 1.0)

    def _get_goal_lift(self, goal_key, platform_name):
        table = self.strategy_calibration.get("goal_lift", {})

        if goal_key in table and platform_name in table[goal_key]:
            return table[goal_key][platform_name]

        return CAMPAIGN_GOAL_PRIORS.get(goal_key, {}).get(platform_name, 1.0)

    def _combine_scores(self, base_ctr, segment_lift, goal_lift):
        final_ctr = base_ctr * segment_lift * goal_lift

        final_ctr = float(np.clip(
            final_ctr,
            0.0001,
            MAX_FINAL_CTR
        ))

        return final_ctr

    def _optimal_duration(self, platform_name):
        platform_decay = self.decay[
            self.decay["platform"].astype(str).str.lower() == platform_name
        ].sort_values("campaign_day")

        if len(platform_decay) == 0:
            return 10

        peak = platform_decay["avg_ctr"].max()
        threshold = peak * DECAY_THRESHOLD

        above = platform_decay[platform_decay["avg_ctr"] >= threshold]

        return int(above["campaign_day"].max()) if len(above) > 0 else 5

    def _budget_estimates(self, ctr, daily_budget, duration_days):
        impressions_per_day = (daily_budget / DEFAULT_CPM_INR) * 1000
        clicks_per_day = impressions_per_day * ctr
        total_clicks = int(clicks_per_day * duration_days)
        cpc = daily_budget / max(clicks_per_day, 1)

        return total_clicks, cpc

    def _platform_fit_score(self, segment_lift, goal_lift):
        avg_lift = (segment_lift + goal_lift) / 2
        score = avg_lift * 50
        return float(np.clip(score, 0, 100))

    def _final_recommendation_score(self, expected_ctr, platform_fit_score, estimated_cpc):
        ctr_score = min(expected_ctr / 0.05, 1.0) * 50
        fit_score = platform_fit_score * 0.35
        cost_score = min(10 / max(estimated_cpc, 0.01), 1.0) * 15

        return ctr_score + fit_score + cost_score

    def _context_row(self, p_cfg, slot_cfg):
        is_app = p_cfg.get("platform_type", 1) == 1
        row = dict(self.profiles["app" if is_app else "web"])
        row["banner_pos"] = str(p_cfg.get("banner_pos", row["banner_pos"]))
        row["site_category"] = str(p_cfg.get("site_category", row.get("site_category", "0")))
        row["app_category"] = str(p_cfg.get("app_category", row.get("app_category", "0")))
        row["is_app"] = "1" if is_app else "0"
        row["hour_of_day"] = str(slot_cfg["hour_of_day"])
        row["day_of_week"] = str(row.get("day_of_week", "0"))
        row["time_slot"] = str(slot_cfg["time_slot"])
        return {feature: str(row.get(feature, "0")) for feature in self.serving_cat}

    def _score_time_slots(self, p_cfg, platform_ctr):
        """Predict click probability for each time slot, scale by the platform
        baseline CTR (same formula as before) and return the best slot."""
        rows, slot_names = [], []
        for slot_name, slot_cfg in TIME_SLOTS.items():
            rows.append(self._context_row(p_cfg, slot_cfg))
            slot_names.append(slot_name)

        X = pd.DataFrame(rows, columns=self.serving_cat)
        probs = self.model.predict_proba(Pool(X, cat_features=self.serving_cat))[:, 1]

        per_slot = pd.Series(probs).groupby(slot_names).mean()
        scores = {slot: float(per_slot[slot]) * platform_ctr for slot in TIME_SLOTS}
        best_slot = max(scores, key=scores.get)
        return best_slot, scores[best_slot]


# ============================================================
# DEMO / CLI
# ============================================================

def print_recommendations(result):
    df = pd.DataFrame(result["platforms"]).rename(columns={
        "rank": "Rank",
        "platform": "Platform",
        "recommended_time": "Recommended Time",
        "recommended_campaign_days": "Campaign Duration (Days)",
        "estimated_clicks": "Estimated Clicks",
        "estimated_cpc_inr": "Estimated CPC (₹)",
        "final_recommendation_score": "Recommendation Score",
    }).drop(columns=["platform_fit_score", "expected_ctr_percent"], errors="ignore")
    print(df.to_string(index=False))


def run_demo():
    rec = CTRRecommender()
    segment, goal, budget = "travel", "market_expansion", 20000

    result = rec.recommend(segment, goal, budget)
    print(f"\nSample: {segment} | {goal} | ₹{budget}/day")
    print("-" * 110)
    print_recommendations(result)

    best = result["best_overall"]
    print(f"\nTop recommendation: {best['platform']} "
          f"(score {best['final_recommendation_score']}, "
          f"{best['estimated_clicks']:,} clicks, ₹{best['estimated_cpc_inr']} CPC, "
          f"best time {best['recommended_time']}, {best['recommended_campaign_days']} days)")


if __name__ == "__main__":
    cmd = sys.argv[1].lower() if len(sys.argv) > 1 else ""
    if cmd == "train":
        train_pipeline()
    elif cmd == "demo":
        run_demo()
    else:
        print(__doc__)
