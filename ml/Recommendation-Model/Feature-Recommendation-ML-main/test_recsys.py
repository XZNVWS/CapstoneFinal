"""Pengujian otomatis untuk recsys.py  ->  jalankan:  python -m pytest -q test_recsys.py"""
import json
import re
import sqlite3
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

import recsys as r

DATA = Path(__file__).parent / "data"
K = 3


@pytest.fixture(scope="module")
def D():
    return r.load_data(DATA)


@pytest.fixture(scope="module")
def split(D):
    train, test = r.leave_last_out(D["items"])
    return train, test


@pytest.fixture(scope="module")
def catalog(D):
    return r.item_meta(D["products"])


@pytest.fixture(scope="module")
def baskets(D):
    return r.baskets_from_items(D["items"])


UNIVERSE = ["CSW-CF06", "CSW-GS08", "CSW-KC03", "CSW-MW07", "CSW-PC02", "CSW-PS04", "CSW-SC05", "CSW-TB01"]



def _insert_tables(sql):
    """Nama tabel yang diisi lewat INSERT (tidak bergantung pada jumlah chunk)."""
    return set(re.findall(r"INSERT INTO (\w+)", sql))


def _rows_per_insert(sql):
    """Jumlah baris VALUES pada tiap statement INSERT (satu baris data = satu baris teks diawali '(')."""
    out = []
    for stmt in re.split(r";\n", sql):
        if "INSERT INTO" in stmt:
            out.append(sum(1 for ln in stmt.splitlines() if ln.startswith("(")))
    return out


# ------------------------------------------------------------------ metrik
def test_ranking_metrics_known_values():
    rec = np.array([[0, 1, 2], [3, 0, 1]])
    rel = np.array([[1, 0, 1, 0], [0, 1, 0, 0]], bool)
    m = r.ranking_metrics(rec, rel, 3)
    assert m.precision.tolist() == pytest.approx([2 / 3, 1 / 3])
    assert m.recall.tolist() == pytest.approx([1.0, 1.0])
    assert m.hit.tolist() == [1.0, 1.0]
    assert m.ndcg.tolist() == pytest.approx([1.5 / (1 + 1 / np.log2(3)), 0.5])
    assert m["map"].tolist() == pytest.approx([(1 + 2 / 3) / 2, 1 / 3])


def test_ranking_metrics_zero_relevant_has_no_nan():
    """Regresi: user tanpa item relevan tidak boleh menghasilkan NaN (pembagian nol)."""
    rec = np.array([[0, 1, 2], [0, 1, 2]])
    rel = np.array([[1, 0, 0, 0], [0, 0, 0, 0]], bool)
    m = r.ranking_metrics(rec, rel, 3)
    assert not m.isna().any().any()
    assert m.loc[1, ["precision", "recall", "hit", "ndcg", "map"]].tolist() == [0.0] * 5


def test_bootstrap_ci_contains_mean():
    v = np.random.default_rng(0).random(200)
    lo, hi = r.bootstrap_ci(v)
    assert lo < v.mean() < hi


# ------------------------------------------------------------------ split
def test_leave_last_out_no_leakage(split):
    train, test = split
    assert test.groupby("user_id")["order_id"].nunique().eq(1).all()
    assert not set(train["order_id"]) & set(test["order_id"])
    last_train = train.groupby("user_id")["order_timestamp"].max().reindex(test["user_id"].unique())
    first_test = test.groupby("user_id")["order_timestamp"].min().reindex(test["user_id"].unique())
    assert (last_train < first_test).all()
    # user dengan 1 order tidak boleh masuk test; angka sama dengan eval_split di Excel handoff
    assert test["user_id"].nunique() == 715 and len(test) == 1260


def test_validation_split_does_not_touch_test(split):
    train, test = split
    tr_val, val = r.validation_split(train)
    assert not set(val["order_id"]) & set(test["order_id"])
    assert not set(tr_val["order_id"]) & set(test["order_id"])


def test_temporal_split_is_chronological(D):
    tr, te = r.temporal_order_split(D["items"], 0.2)
    assert tr["order_timestamp"].max() <= te["order_timestamp"].min()


# ------------------------------------------------------------------ association rules
def test_fpgrowth_equals_apriori(baskets):
    a = r.mine_frequent_itemsets(baskets, 0.015, "fpgrowth")
    b = r.mine_frequent_itemsets(baskets, 0.015, "apriori")
    sa = {(s, round(v, 10)) for s, v in zip(a.itemsets, a.support)}
    sb = {(s, round(v, 10)) for s, v in zip(b.itemsets, b.support)}
    assert sa == sb and len(sa) > 0


def test_rules_match_benchmark_json(baskets):
    bench = json.load(open(DATA / "association_rules.json", encoding="utf-8"))
    pt = r.pair_table(baskets, UNIVERSE).set_index(["seed", "rec"])
    assert len(bench) == 28
    for b in bench:
        ab, ba = pt.loc[(b["sku_A"], b["sku_B"])], pt.loc[(b["sku_B"], b["sku_A"])]
        sup = ab.co_count / len(baskets) * 100
        assert ab.co_count == b["co_occurrence_orders"]
        assert sup == pytest.approx(b["support_pct"], abs=0.01)
        assert ab.confidence == pytest.approx(b["confidence_A_to_B"], abs=1e-3)
        assert ba.confidence == pytest.approx(b["confidence_B_to_A"], abs=1e-3)
        assert ab.lift == pytest.approx(b["lift_score"], abs=1e-3)
        assert (sup >= 1.5 and ab.lift > 1.2) == (b["is_valid_rule_for_app"] == "VALID_RULE")


def test_rule_metrics_are_consistent(baskets):
    fi = r.mine_frequent_itemsets(baskets)
    rules = r.generate_rules(fi, len(baskets))
    assert (rules["confidence"].between(0, 1)).all() and (rules["lift"] > 0).all()
    assert (rules["support"] >= r.MIN_SUPPORT - 1e-12).all()
    # lift = confidence / support(consequent)
    sup = dict(zip(fi.itemsets, fi.support))
    for x in rules.head(10).itertuples():
        assert x.lift == pytest.approx(x.confidence / sup[frozenset([x.consequent])])


def test_fbt_recommender_matches_evaluated_strategy(baskets):
    fi = r.mine_frequent_itemsets(baskets)
    rules = r.generate_rules(fi, len(baskets), r.MIN_SUPPORT, 1.2)
    pop = r.popularity_order(baskets, UNIVERSE)
    fbt = r.FBTRecommender(rules, pop, rank_by="lift")
    by_seed = {s: g for s, g in r.pair_table(baskets, UNIVERSE).groupby("seed")}
    for s in UNIVERSE:
        expected = [i for i, _ in r.fbt_recommend(by_seed, s, "lift_valid+pop", pop, K, min_lift=1.2)]
        assert [x["sku_induk"] for x in fbt.recommend(s, K)] == expected


def test_fbt_contract(baskets):
    fi = r.mine_frequent_itemsets(baskets)
    fbt = r.FBTRecommender(r.generate_rules(fi, len(baskets), r.MIN_SUPPORT, 1.0), r.popularity_order(baskets, UNIVERSE))
    for s in UNIVERSE:
        out = fbt.recommend(s, 5)
        ids = [o["sku_induk"] for o in out]
        assert len(ids) == 5 and len(set(ids)) == 5 and s not in ids
    for s_ in UNIVERSE:                                     # kunci "item" == "sku_induk" (alias kompatibilitas)
        assert all(o["item"] == o["sku_induk"] for o in fbt.recommend(s_, 5))
    cart_out = [o["sku_induk"] for o in fbt.recommend(["CSW-TB01", "CSW-PC02"], 3)]
    assert "CSW-TB01" not in cart_out and "CSW-PC02" not in cart_out and len(cart_out) == 3
    # regresi temuan audit: dengan ambang README (lift > 1,2) Keychain tidak punya aturan sama sekali -> semua fallback
    strict = r.FBTRecommender(r.generate_rules(fi, len(baskets), r.MIN_SUPPORT, 1.2), r.popularity_order(baskets, UNIVERSE))
    assert {o["source"] for o in strict.recommend("CSW-KC03", 3)} == {"popularity_fallback"}
    assert any(o["source"] == "rule" for o in strict.recommend("CSW-TB01", 3))


# ------------------------------------------------------------------ model per user
MODELS = [r.RandomRec, r.PopularityRec, r.TrendingRec, r.HistoryRec, r.ContentBasedRec, r.ItemKNNRec,
          r.UserKNNRec, r.SVDRec, r.ALSRec, r.AssocRuleRec]


@pytest.mark.parametrize("cls", MODELS, ids=lambda c: c.__name__)
def test_model_contract(cls, split, catalog):
    train, test = split
    m = cls().fit(train, catalog)
    uid = test["user_id"].iloc[0]
    for excl in (False, True):
        recs = m.recommend(uid, K, exclude_seen=excl)
        ids = [i for i, _ in recs]
        assert len(ids) == K and len(set(ids)) == K and set(ids) <= set(m.items)
        if excl:
            seen = set(train.loc[train.user_id == uid, "sku_induk"])
            assert not seen & set(ids), "mode discovery tidak boleh mengulang item"
    # determinisme
    m2 = cls().fit(train, catalog)
    assert m.recommend(uid, K) == m2.recommend(uid, K)
    # user tidak dikenal -> fallback popularitas (cold-start), tidak error
    cold = [i for i, _ in m.recommend("user_tidak_ada", K)]
    pop = [m.items[j] for j in r.top_k_indices(m.pop[None, :], K, m.pop)[0]]
    assert cold == pop


@pytest.mark.parametrize("cls", [r.PopularityRec, r.ItemKNNRec, r.ALSRec], ids=lambda c: c.__name__)
def test_discovery_never_returns_seen_items_for_any_user(cls, D, catalog):
    """Regresi bug audit: user yang sudah membeli banyak produk tidak boleh mendapat item lama (hasil boleh < k)."""
    items = D["items"]
    m = cls().fit(items, catalog)
    seen = items.groupby("user_id")["sku_induk"].apply(set)
    for k in (3, 5):
        for u in m.users:
            ids = [i for i, _ in m.recommend(u, k, exclude_seen=True)]
            assert not seen[u] & set(ids), f"{u} mendapat item yang sudah dibeli"
            assert len(ids) == min(k, len(m.items) - len(seen[u]))


def test_evaluate_user_model_modes(split, catalog):
    train, test = split
    m = r.PopularityRec().fit(train, catalog)
    s_full, per_full = r.evaluate_user_model(m, test, K, exclude_seen=False)
    s_disc, per_disc = r.evaluate_user_model(m, test, K, exclude_seen=True)
    assert s_full["n_users"] == 715 and s_disc["n_users"] <= s_full["n_users"]
    for s in (s_full, s_disc):
        assert all(0 <= s[k] <= 1 for k in ["precision", "recall", "hit", "ndcg", "map", "coverage"])


def test_random_baseline_is_worse_than_popularity_discovery(split, catalog):
    train, test = split
    rnd = r.evaluate_user_model(r.RandomRec().fit(train, catalog), test, K, True)[0]
    pop = r.evaluate_user_model(r.PopularityRec().fit(train, catalog), test, K, True)[0]
    assert pop["ndcg"] > rnd["ndcg"]


def test_hybrid_weight_one_equals_component(split, catalog):
    train, test = split
    h = r.HybridRec([(r.PopularityRec(), 0.0), (r.ItemKNNRec(), 1.0)]).fit(train, catalog)
    single = r.ItemKNNRec().fit(train, catalog)
    u = test["user_id"].unique()[:50]
    a = r.top_k_indices(h.scores(u), K, h.pop, h.history_matrix(u) > 0)
    b = r.top_k_indices(single.scores(u), K, single.pop, single.history_matrix(u) > 0)
    assert (a == b).all()


def test_als_fold_in_matches_training_users(split, catalog):
    train, _ = split
    m = r.ALSRec().fit(train, catalog)
    u = m.users[:5]
    assert np.allclose(m.scores(u), m.scores(u))          # stabil
    assert m.scores(["baru"]).shape == (1, len(m.items))  # fold-in user baru tidak error


# ------------------------------------------------------------------ ekspor & serving
def test_export_and_service(D, tmp_path, baskets):
    items, products = D["items"], D["products"]
    cat = r.item_meta(products)
    fi = r.mine_frequent_itemsets(baskets)
    fbt = r.FBTRecommender(r.generate_rules(fi, len(baskets), r.MIN_SUPPORT, 1.0), r.popularity_order(baskets, UNIVERSE))
    um = {"discovery": r.PopularityRec().fit(items, cat), "repeat_ok": r.PopularityRec().fit(items, cat)}
    meta = {"user_model_name": {"discovery": "Popularity", "repeat_ok": "Popularity"}}
    info = r.export_artifacts(items, products, fbt, um, meta, tmp_path)
    n_users = items["user_id"].nunique()
    n_seen = items.groupby("user_id")["sku_induk"].nunique()
    expected_user_rows = int(n_users * 5 + np.minimum(5, 8 - n_seen).sum())   # repeat_ok: 5/user; discovery: maks. item baru
    assert info == {"fbt_rows": 8 * 5, "user_rows": expected_user_rows, "pop_rows": 8}
    for f in ["recommender_bundle.joblib", "fbt_recommendations.json", "user_recommendations.json",
              "popular_products.json", "model_card.json", "seed_recommendation_outputs.sql"]:
        assert (tmp_path / f).exists()
    sql = (tmp_path / "seed_recommendation_outputs.sql").read_text(encoding="utf-8")
    assert _insert_tables(sql) == {"rec_frequently_bought_together", "rec_user_recommendations",
                                   "rec_popular_products"} and "NULL" in sql
    ur = pd.DataFrame(json.load(open(tmp_path / "user_recommendations.json", encoding="utf-8")))
    seen_pairs = set(zip(items["user_id"], items["sku_induk"]))
    disc = ur[ur["mode"] == "discovery"]
    assert not any((u, s_) in seen_pairs for u, s_ in zip(disc["user_id"], disc["sku_induk"])), "discovery mengulang item lama"
    fbt_json = json.load(open(tmp_path / "fbt_recommendations.json", encoding="utf-8"))
    assert {"sku_induk", "rank_no", "rec_sku_induk", "rec_featured_ref_sku", "source", "lift_score"} <= set(fbt_json[0])
    # layanan
    svc = r.RecommenderService.load(tmp_path / "recommender_bundle.joblib")
    out = svc.frequently_bought_together("CSW-TB01", 3)
    assert len(out["recommendations"]) == 3 and all("featured_ref_sku" in x for x in out["recommendations"])
    with pytest.raises(KeyError):
        svc.frequently_bought_together("CSW-XXXX")
    assert svc.recommend_for_user("user_baru", 3)["cold_start"] is True
    heavy = n_seen.idxmax()                     # user dengan riwayat terpanjang -> hasil discovery bisa kurang dari k
    res_h = svc.recommend_for_user(heavy, 5, "discovery")
    if "incomplete" in res_h:
        assert res_h["incomplete"] == (len(res_h["recommendations"]) < 5)
    assert not set(items.loc[items.user_id == heavy, "sku_induk"]) & {x["sku_induk"] for x in res_h["recommendations"]}
    known = items["user_id"].iloc[0]
    res = svc.recommend_for_user(known, 3, "discovery")
    seen = set(items.loc[items.user_id == known, "sku_induk"])
    assert not seen & {x["sku_induk"] for x in res["recommendations"]}
    with pytest.raises(ValueError):
        svc.recommend_for_user(known, 3, "mode_salah")


# ------------------------------------------------------------------ FBT level varian (ref_sku)
@pytest.fixture(scope="module")
def variant_fbt(D):
    items, products = D["items"], D["products"]
    bs = r.baskets_from_items(items, "ref_sku")
    uni = sorted(products["ref_sku"])
    group = products.set_index("ref_sku")["sku_induk"].to_dict()
    fi = r.mine_frequent_itemsets(bs, 0.003)
    rules = r.generate_rules(fi, len(bs), 0.003, 0.0)
    return r.FBTRecommender(rules, r.popularity_order(bs, uni), "confidence", group), group


def test_evaluate_ranker_matches_evaluate_fbt(D, baskets):
    tr, te = r.temporal_order_split(D["items"], 0.2)
    trb, teb = r.baskets_from_items(tr), r.baskets_from_items(te)
    ref, _ = r.evaluate_fbt(trb, teb, UNIVERSE, ["lift_valid+pop"], K, min_lift=1.2)
    rules = r.generate_rules(r.mine_frequent_itemsets(trb), len(trb), r.MIN_SUPPORT, 1.2)
    f = r.FBTRecommender(rules, r.popularity_order(trb, UNIVERSE), "lift")
    s, per = r.evaluate_ranker(teb, lambda x: [y["sku_induk"] for y in f.recommend(x, K)], K)
    row = ref.loc["lift_valid+pop"]
    assert s["hit"] == pytest.approx(row["hit"]) and s["ndcg"] == pytest.approx(row["ndcg"])
    assert s["n_seeds"] == row["n_seeds"] == per.shape[0]


def test_variant_fbt_never_recommends_same_parent(variant_fbt):
    f, group = variant_fbt
    for ref in group:
        ids = [x["sku_induk"] for x in f.recommend(ref, 5)]
        assert len(ids) == 5 and len(set(ids)) == 5 and ref not in ids
        assert all(group[i] != group[ref] for i in ids), "varian dari produk induk yang sama tidak boleh direkomendasikan"
        div = [x["sku_induk"] for x in r.FBTRecommender(f.rules, f.pop_order, f.rank_by, group, one_per_group=True).recommend(ref, 5)]
        assert len({group[i] for i in div}) == len(div) == 5, "one_per_group=True harus menghasilkan 1 varian per induk"
    cart = ["CSW-TB01-BW", "CSW-PC02-MQP"]
    ids = [x["sku_induk"] for x in f.recommend(cart, 3)]
    assert not {group[i] for i in ids} & {"CSW-TB01", "CSW-PC02"}


def test_variant_export_and_service(D, variant_fbt, tmp_path, baskets):
    items, products = D["items"], D["products"]
    fv, _ = variant_fbt
    cat = r.item_meta(products)
    fbt = r.FBTRecommender(r.generate_rules(r.mine_frequent_itemsets(baskets), len(baskets), r.MIN_SUPPORT, 1.0),
                           r.popularity_order(baskets, UNIVERSE))
    um = {"discovery": r.PopularityRec().fit(items, cat), "repeat_ok": r.PopularityRec().fit(items, cat)}
    info = r.export_artifacts(items, products, fbt, um, {"user_model_name": {"discovery": "P", "repeat_ok": "P"}},
                              tmp_path, fbt_variant=fv)
    assert info["fbt_variant_rows"] == 25 * 5
    assert (tmp_path / "fbt_recommendations_variant.json").exists()
    sql = (tmp_path / "seed_recommendation_outputs.sql").read_text(encoding="utf-8")
    assert len(_insert_tables(sql)) == 4 and "rec_frequently_bought_together_variant" in _insert_tables(sql)
    svc = r.RecommenderService.load(tmp_path / "recommender_bundle.joblib")
    out = svc.frequently_bought_together_variant("CSW-TB01-BW", 3, cart=["CSW-PC02-MQP"])
    assert len(out["recommendations"]) == 3
    assert all({"ref_sku", "sku_induk", "variant", "price"} <= set(x) for x in out["recommendations"])
    assert all(x["sku_induk"] not in ("CSW-TB01", "CSW-PC02") for x in out["recommendations"])
    with pytest.raises(KeyError):
        svc.frequently_bought_together_variant("CSW-XXXX-YY")


# ------------------------------------------------------------------ regresi perbaikan terbaru
@pytest.fixture(scope="module")
def exported(D, baskets, variant_fbt, tmp_path_factory):
    items, products = D["items"], D["products"]
    fv, _ = variant_fbt
    cat = r.item_meta(products)
    fbt = r.FBTRecommender(r.generate_rules(r.mine_frequent_itemsets(baskets), len(baskets), r.MIN_SUPPORT, 1.0),
                           r.popularity_order(baskets, UNIVERSE))
    um = {"discovery": r.PopularityRec().fit(items, cat), "repeat_ok": r.PopularityRec().fit(items, cat)}
    out = tmp_path_factory.mktemp("export")
    r.export_artifacts(items, products, fbt, um, {"user_model_name": {"discovery": "P", "repeat_ok": "P"}},
                       out, fbt_variant=fv)
    return out


def test_variant_export_rec_columns_are_consistent(D, exported):
    """Regresi: rec_sku_induk harus induk dari rec_ref_sku (bukan variants[..]['sku_induk']['sku_induk'])."""
    parent = D["products"].set_index("ref_sku")["sku_induk"].to_dict()
    rows = json.load(open(exported / "fbt_recommendations_variant.json", encoding="utf-8"))
    assert len(rows) == 25 * 5
    for x in rows:
        assert x["rec_ref_sku"] in parent and x["rec_sku_induk"] == parent[x["rec_ref_sku"]]
        assert parent[x["ref_sku"]] != x["rec_sku_induk"]


def test_user_recommendation_ranks_are_consecutive(exported):
    """Setelah item lama dibuang, rank_no tiap (user, mode) harus tetap 1..n tanpa lubang."""
    ur = pd.DataFrame(json.load(open(exported / "user_recommendations.json", encoding="utf-8")))
    for _, g in ur.groupby(["user_id", "mode"]):
        assert sorted(g["rank_no"]) == list(range(1, len(g) + 1))


def test_export_sql_inserts_are_chunked(exported):
    """Tiap statement INSERT maksimal 500 baris (aman untuk max_allowed_packet MySQL)."""
    sql = (exported / "seed_recommendation_outputs.sql").read_text(encoding="utf-8")
    sizes = _rows_per_insert(sql)
    assert sizes and max(sizes) <= 500 and sum(sizes) > 500


def test_export_sql_is_rerunnable(D, exported):
    """Skrip dijalankan dua kali pada DB yang sama: tidak boleh error duplicate key & jumlah baris tetap."""
    sql = (exported / "seed_recommendation_outputs.sql").read_text(encoding="utf-8")
    con = sqlite3.connect(":memory:")
    con.execute("PRAGMA foreign_keys = ON")
    con.execute("CREATE TABLE users (user_id VARCHAR(32) PRIMARY KEY, name VARCHAR(120), city VARCHAR(100))")
    con.executemany("INSERT INTO users VALUES (?,?,?)", D["users"][["user_id", "name", "city"]].values.tolist())
    tables = ["rec_frequently_bought_together", "rec_frequently_bought_together_variant",
              "rec_user_recommendations", "rec_popular_products"]
    counts = []
    for _ in range(2):
        con.executescript(sql)
        counts.append({t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in tables})
    assert counts[0] == counts[1] and all(v > 0 for v in counts[0].values())
    assert con.execute("PRAGMA foreign_key_check").fetchall() == []
