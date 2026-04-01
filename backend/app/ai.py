# app/ai.py
from __future__ import annotations
from typing import List, Dict, Any, Optional
import os, re

from app.config import (
    AI_PROVIDER, EMB_MODEL, NLI_MODEL, OPENAI_API_KEY,
    OPENAI_MODEL, AI_MAX_BLOCKS
)

# =========================
# Heuristic (fallback)
# =========================
def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[.,;:()«»\"']", " ", s.lower())).strip()

def _tokens(s: str) -> set[str]:
    return {w for w in _norm(s).split(" ") if len(w) > 2}

def _jaccard(a: str, b: str) -> float:
    A, B = _tokens(a), _tokens(b)
    if not A and not B: return 1.0
    return len(A & B) / max(1, len(A | B))

def _heuristic(blocks: List[str], rules: Dict[str, Any]) -> List[Dict[str, Any]]:
    issues: List[Dict[str, Any]] = []
    dup_thr = float(rules.get("duplicateThreshold", 0.9))

    # дубли
    for i in range(len(blocks)):
        for j in range(i + 1, len(blocks)):
            sim = _jaccard(blocks[i], blocks[j])
            if sim >= dup_thr:
                issues.append({
                    "id": f"dup-{i}-{j}", "type": "duplicate",
                    "severity": "medium" if sim > 0.95 else "low",
                    "message": f"Похожие формулировки (сходство {sim*100:.1f}%)",
                    "refs": [f"0:{i}", f"0:{j}"],
                })

    # простые конфликты
    def has(pat): return lambda t: bool(re.search(pat, _norm(t)))
    term = has(r"(срок|дн|месяц|оплат|исполнен|поставк|предоставлен)")
    jur  = has(r"(подсудн|арбитраж|суд|место рассмотрения)")
    pen  = has(r"(неусто|штраф|пеня|%)")

    for i in range(len(blocks)):
        for j in range(i + 1, len(blocks)):
            a, b = blocks[i], blocks[j]
            if term(a) and term(b):
                na, nb = re.findall(r"\d+%?", a), re.findall(r"\d+%?", b)
                if na and nb and na != nb:
                    issues.append({
                        "id": f"term-{i}-{j}", "type":"conflict","subtype":"terms",
                        "severity":"high", "message": f"Разные сроки/числа: {na} vs {nb}",
                        "refs":[f"0:{i}", f"0:{j}"],
                    })

            if jur(a) and jur(b):
                ca = re.search(r"(москв|санкт\-петербург|екатеринбург|новосибирск|казан|рф|россия)", _norm(a))
                cb = re.search(r"(москв|санкт\-петербург|екатеринбург|новосибирск|казан|рф|россия)", _norm(b))
                if ca and cb and ca.group(0) != cb.group(0):
                    issues.append({
                        "id": f"jur-{i}-{j}", "type":"conflict","subtype":"jurisdiction",
                        "severity":"high", "message": f"Разная подсудность: {ca.group(0)} vs {cb.group(0)}",
                        "refs":[f"0:{i}", f"0:{j}"],
                    })

            if pen(a) and pen(b):
                pa, pb = re.findall(r"\d+%?", a), re.findall(r"\d+%?", b)
                if pa and pb and pa != pb:
                    issues.append({
                        "id": f"pen-{i}-{j}", "type":"conflict","subtype":"penalty",
                        "severity":"medium", "message": f"Разные санкции: {pa} vs {pb}",
                        "refs":[f"0:{i}", f"0:{j}"],
                    })
    return issues


# =========================
# Local (embeddings + NLI)
# =========================
_emb = None
_nli = None

def _load_local() -> None:
    """Ленивая инициализация локальных моделей."""
    global _emb, _nli
    if _emb is not None and _nli is not None:
        return
    import torch
    from sentence_transformers import SentenceTransformer
    from transformers import pipeline

    if torch.backends.mps.is_available():
        dev, dev_id = "mps", 0
    elif torch.cuda.is_available():
        dev, dev_id = "cuda", 0
    else:
        dev, dev_id = "cpu", -1

    _emb = SentenceTransformer(EMB_MODEL, device=dev)
    _nli = pipeline(
        "text-classification",
        model=NLI_MODEL,
        tokenizer=NLI_MODEL,
        return_all_scores=True,
        device=dev_id,
    )

def _cos(a, b) -> float:
    import numpy as np
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-12))

def _contr_score(a: str, b: str) -> float:
    """
    Вернём вероятность 'contradiction' для пары (a,b).
    Поддерживаем разные форматы ответа pipeline и LABEL_0/1/2.
    """
    pred = _nli(a, text_pair=b, return_all_scores=True)  # type: ignore
    # pred может быть [ [scores...] ] или [scores...]
    scores = pred[0] if isinstance(pred, list) and pred and isinstance(pred[0], (list, tuple)) else pred

    out: Dict[str, float] = {}
    id2label = getattr(getattr(_nli, "model", None), "config", None)  # type: ignore
    id2label = getattr(id2label, "id2label", None)

    for s in scores:
        if isinstance(s, dict):
            label, score = s.get("label"), s.get("score")
        else:
            label, score = getattr(s, "label", None), getattr(s, "score", None)
        if label is None or score is None:
            continue

        lab = str(label).lower()
        if lab.startswith("label_") and id2label:
            try:
                idx = int(lab.split("_")[1])
                lab = str(id2label[idx]).lower()
            except Exception:
                pass
        out[lab] = float(score)

    return float(out.get("contradiction", 0.0))

def _local(blocks: List[str], rules: Dict[str, Any]) -> List[Dict[str, Any]]:
    _load_local()
    issues: List[Dict[str, Any]] = []
    b = blocks[: int(AI_MAX_BLOCKS or 300) ]

    # дубли
    emb = _emb.encode(b, normalize_embeddings=True)  # type: ignore
    thr = float(rules.get("duplicateThreshold", 0.9))
    for i in range(len(b)):
        for j in range(i + 1, len(b)):
            sim = _cos(emb[i], emb[j])
            if sim >= thr:
                issues.append({
                    "id": f"dup-{i}-{j}", "type": "duplicate",
                    "severity": "medium" if sim > 0.95 else "low",
                    "message": f"Похожие формулировки (сходство {sim*100:.1f}%)",
                    "refs": [f"0:{i}", f"0:{j}"],
                })

    # кандидаты на конфликты
    term = lambda t: bool(re.search(r"(срок|дн|месяц|оплат|исполнен|поставк|предоставлен)", _norm(t)))
    jur  = lambda t: bool(re.search(r"(подсудн|арбитраж|суд|место рассмотрения)", _norm(t)))
    pen  = lambda t: bool(re.search(r"(неусто|штраф|пеня|%)", _norm(t)))

    def pairs(pred):
        idx = [k for k, t in enumerate(b) if pred(t)]
        return [(i, j) for x, i in enumerate(idx) for j in idx[x + 1:]]

    for subtype, pred in [("terms", term), ("jurisdiction", jur), ("penalty", pen)]:
        for i, j in pairs(pred):
            c = max(_contr_score(b[i], b[j]), _contr_score(b[j], b[i]))
            if c >= 0.60:
                issues.append({
                    "id": f"nli-{subtype}-{i}-{j}",
                    "type": "conflict", "subtype": subtype,
                    "severity": "high",
                    "message": f"Семантическое противоречие ({subtype})",
                    "refs": [f"0:{i}", f"0:{j}"],
                })

    return issues


# =========================
# OpenAI (ленивый; опционально)
# =========================
def _openai_suggestion(a: str, b: str) -> Optional[str]:
    key = OPENAI_API_KEY
    if not key: return None
    from openai import OpenAI  # type: ignore[reportMissingImports]
    client = OpenAI(api_key=key)
    prompt = f"Ты юрист. Даны A и B, противоречат. Дай 1–2 короткие нейтральные формулировки.\nA:{a}\nB:{b}"
    r = client.chat.completions.create(
        model=OPENAI_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2
    )
    return r.choices[0].message.content.strip() if r.choices else None


# =========================
# Public API
# =========================
def analyze_ai(blocks: List[str], rules: Dict[str, Any] | None = None) -> List[Dict[str, Any]]:
    rules = rules or {}
    provider = (AI_PROVIDER or "heuristic").lower()
    if provider == "local":
        return _local(blocks, rules)
    elif provider == "openai":
        base = _heuristic(blocks, rules)
        out = []
        for it in base:
            if it.get("type") == "conflict" and len(it.get("refs", [])) >= 2:
                try:
                    i = int(it["refs"][0].split(":")[1])
                    j = int(it["refs"][1].split(":")[1])
                    it["suggestion"] = _openai_suggestion(blocks[i], blocks[j])
                except Exception:
                    pass
            out.append(it)
        return out
    else:
        return _heuristic(blocks, rules)